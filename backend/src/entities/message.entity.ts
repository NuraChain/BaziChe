import { Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { FileAs } from '../domains/chat/files.ts';
import { ChatFile } from './chat-file.entity.ts';
import { Conversation } from './conversation.entity.ts';
import { Device } from '../api/devices/entities/device.entity.ts';
import { User } from '../api/auth/entities/user.entity.ts';
import { VoiceNote } from './voice-note.entity.ts';

export type MessageKind = 'text' | 'voice' | 'file' | 'reaction' | 'edit' | 'deleted' | 'system' | 'invite' | 'result';

/**
 * One line in a conversation: words XOR a payload.
 *
 * `body` is what a person typed - and what becomes ciphertext when the sealing lands, without
 * this shape moving. `payload` is `{ key, params }` for the three kinds the SERVER authors, so
 * they render through the message catalogue and follow a language switch. A CHECK holds the
 * exclusive-or, because a system message carrying prose is exactly how a server ends up
 * pretending to quote somebody.
 *
 * A text message also carries its ENVELOPE. Those six columns are the half of the AAD that is not
 * already a column elsewhere, and a CHECK holds them to the kind: a sealed row has all of them, a
 * server-authored line has none. A line that could grow a signature would be a line claiming an
 * author it does not have.
 *
 * A reaction and an edit are sealed rows ABOUT another row, and `target_id` says which: the one
 * column of theirs in the clear, so that a page of history can be handed what is about it.
 *
 * A voice message is sealed as a line is, and `voice_id` names its file in the clear the same way:
 * the server has to know which file a message names to decide who may fetch it and when it can go.
 * Its sealed document names the file again, so a row moved onto another file opens as tampered.
 *
 * A photo, a video or a file (`file`) is the same again: sealed as a line is, `file_id` naming its
 * file in the clear, and the sealed document naming it again with its key, its name and its size.
 * What it was sent as (`file_as`) is in the clear as well, so a conversation's photos and videos can be
 * paged apart from its files; the document says it again, and a reader refuses a row whose two
 * disagree. Photos and videos sent together are an album: each its own message, all with the album id
 * their sender chose (`album_id`), which every item's document names again with its place.
 */
@Check('messages_body_xor_payload', `(kind in ('text', 'voice', 'file', 'reaction', 'edit') and body is not null and payload is null) or (kind in ('system', 'invite', 'result') and payload is not null and body is null) or (kind = 'deleted' and body is null and payload is null)`)
@Check('messages_kind_known', `kind in ('text', 'voice', 'file', 'reaction', 'edit', 'deleted', 'system', 'invite', 'result')`)
@Check('messages_line_is_plain', `kind in ('text', 'voice', 'file', 'reaction', 'edit', 'deleted') or ( epoch is null and seq is null and iv is null and sender_device_id is null and signature is null and client_at is null and commitment is null and frank is null )`)
@Check('messages_about_has_target', `(kind in ('reaction', 'edit')) = (target_id is not null)`)
@Check('messages_text_has_sender', `kind not in ('text', 'voice', 'file', 'reaction', 'edit', 'deleted') or sender_id is not null`)
@Check('messages_text_is_sealed', `kind not in ('text', 'voice', 'file', 'reaction', 'edit') or ( epoch is not null and seq is not null and iv is not null and sender_device_id is not null and signature is not null and client_at is not null and commitment is not null and frank is not null )`)
@Check('messages_tombstone_is_empty', `kind <> 'deleted' or ( iv is null and signature is null and commitment is null and frank is null )`)
@Index('messages_expires_at', ['expiresAt'], { where: `expires_at is not null` })
@Index('messages_sender_seq', ['conversationId', 'epoch', 'senderDeviceId', 'seq'], { unique: true, where: `seq is not null` })
@Check('messages_file_names_file', `(kind = 'file') = (file_id is not null)`)
@Check('messages_voice_names_file', `(kind = 'voice') = (voice_id is not null)`)
@Index('messages_target', ['targetId'], { where: `target_id is not null` })
@Index('messages_file', ['fileId'], { where: `file_id is not null` })
@Index('messages_voice', ['voiceId'], { where: `voice_id is not null` })
@Check('messages_file_as_known', `file_as is null or file_as in ('photo', 'video', 'file')`)
@Check('messages_file_says_as', `(kind = 'file') = (file_as is not null)`)
@Check('messages_album_is_media', `album_id is null or (kind = 'file' and file_as in ('photo', 'video'))`)
@Index('messages_album', ['albumId'], { where: `album_id is not null` })
@Index('messages_media', ['conversationId', 'createdAt', 'id'], { where: `file_as in ('photo', 'video')` })
@Index('messages_files', ['conversationId', 'createdAt', 'id'], { where: `file_as = 'file'` })
@Index('messages_voices', ['conversationId', 'createdAt', 'id'], { where: `kind = 'voice'` })
@Entity('messages')
export class Message
{
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ name: 'conversation_id', type: 'uuid' })
    conversationId!: string;

    @Column({ name: 'sender_id', type: 'uuid', nullable: true })
    senderId!: string | null;

    @Column({ type: 'varchar', length: 16 })
    kind!: MessageKind;

    @Column({ type: 'text', nullable: true })
    body!: string | null;

    @Column({ type: 'jsonb', nullable: true })
    payload!: Record<string, unknown> | null;

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date;

    /** Which frozen recipient set this was sealed under. Null for a server-authored line. */
    @Column({ type: 'int', nullable: true })
    epoch!: number | null;

    /** This sender device's own counter within the epoch, unique per device rather than per thread. */
    @Column({ type: 'bigint', nullable: true })
    seq!: string | null;

    @Column({ type: 'text', nullable: true })
    iv!: string | null;

    @Column({ name: 'sender_device_id', type: 'varchar', length: 22, nullable: true })
    senderDeviceId!: string | null;

    @Column({ type: 'text', nullable: true })
    signature!: string | null;

    /** When the SENDER says it was written. Bound into the AAD, so it cannot be re-dated. */
    @Column({ name: 'client_at', type: 'timestamptz', nullable: true })
    clientAt!: Date | null;

    /**
     * The franking commitment the sender published, and this server's MAC over it.
     *
     * The commitment is `HMAC(frankingKey, plaintext)` with a key sealed inside the message, so this
     * is a value nothing here can invert or guess. The frank is what a reporter cannot forge: it is
     * the only reason to believe a disclosed message is real.
     */
    @Column({ type: 'text', nullable: true })
    commitment!: string | null;

    @Column({ type: 'text', nullable: true })
    frank!: string | null;

    /**
     * When this message stops existing. Null means it does not.
     *
     * Taken from the signed envelope rather than decided here, which is what makes it trustworthy:
     * this server can delete the row on time and cannot extend a message's life by a second.
     */
    @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
    expiresAt!: Date | null;

    @Column({ name: 'target_id', type: 'uuid', nullable: true })
    targetId!: string | null;

    /** The file a voice message plays. Null on everything else, a tombstone included. */
    @Column({ name: 'voice_id', type: 'uuid', nullable: true })
    voiceId!: string | null;

    @ManyToOne(() => VoiceNote, { nullable: true })
    @JoinColumn({ name: 'voice_id', referencedColumnName: 'id' })
    voice!: VoiceNote | null;

    /** The file a photo, a video or a file message names. Null on everything else, a tombstone included. */
    @Column({ name: 'file_id', type: 'uuid', nullable: true })
    fileId!: string | null;

    @ManyToOne(() => ChatFile, { nullable: true })
    @JoinColumn({ name: 'file_id', referencedColumnName: 'id' })
    file!: ChatFile | null;

    /** What the file was sent as: `photo`, `video` or `file`. Null on everything that names no file. */
    @Column({ name: 'file_as', type: 'varchar', length: 8, nullable: true })
    fileAs!: FileAs | null;

    /** The album its sender sent it in, photos and videos alone. Null on everything else, a tombstone included. */
    @Column({ name: 'album_id', type: 'uuid', nullable: true })
    albumId!: string | null;

    @ManyToOne(() => Message, { onDelete: 'CASCADE', nullable: true })
    @JoinColumn({ name: 'target_id', referencedColumnName: 'id' })
    target!: Message | null;

    @ManyToOne(() => Conversation, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'conversation_id', referencedColumnName: 'id' })
    conversation!: Conversation;

    @ManyToOne(() => Device, { nullable: true })
    @JoinColumn({ name: 'sender_device_id', referencedColumnName: 'id' })
    senderDevice!: Device | null;

    @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'sender_id', referencedColumnName: 'id' })
    sender!: User | null;
}
