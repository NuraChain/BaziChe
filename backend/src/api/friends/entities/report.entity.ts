import { Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { ChatFile } from '../../chat/index.ts';
import { Message } from '../../chat/index.ts';
import { User } from '../../auth/index.ts';
import { VoiceNote } from '../../chat/index.ts';

export type ReportCategory = 'harassment' | 'spam' | 'cheating' | 'inappropriate' | 'other';

export type ReportStatus = 'received' | 'reviewed' | 'actioned';

/**
 * A report, and the one message the reporter chose to show, if they chose to show one.
 *
 * Under `nura-e2ee/v1` the server cannot read a conversation, so a report carries who and why -
 * and a disclosure is the reporter opening exactly ONE message, verified against the frank this
 * server stored when it passed through. A report with nothing attached is still a report:
 * reporting somebody for what they have been doing across a room was always legitimate.
 *
 * The disclosure OUTLIVES the message. `message_id` may go null when the row is deleted - by
 * expiry, most obviously - while the words, the key and the moment stay, because expiry must not
 * become a way to destroy the evidence in a report already filed. `0016` is where those two rules
 * were separated; holding all four together was what wedged `sweepExpired` for a whole deployment.
 *
 * A voice message disclosed keeps its file (`voice_id`) for as long as the report is kept: the key
 * is in the document, and the file is the evidence. The foreign key lets nothing delete a file a
 * report names, so every way a file is let go asks the reports first. A photo, a video or a file
 * disclosed keeps its file (`file_id`) the same way.
 */
@Check('reports_category_known', `category in ('harassment', 'spam', 'cheating', 'inappropriate', 'other')`)
@Check('reports_file_disclosed', `file_id is null or disclosed is not null`)
@Check('reports_disclosure_whole', `(disclosed is null and disclosed_key is null and disclosed_at is null) or (disclosed is not null and disclosed_key is not null and disclosed_at is not null)`)
@Check('reports_message_has_disclosure', `message_id is null or disclosed is not null`)
@Check('reports_not_self', `reporter <> against`)
@Check('reports_status_known', `status in ('received', 'reviewed', 'actioned')`)
@Check('reports_voice_disclosed', `voice_id is null or disclosed is not null`)
@Index('reports_file', ['fileId'], { where: 'file_id is not null' })
@Index('reports_mine', ['reporter'])
@Index('reports_voice', ['voiceId'], { where: 'voice_id is not null' })
@Entity('reports')
export class Report
{
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'uuid' })
    reporter!: string;

    @Column({ type: 'uuid' })
    against!: string;

    @Column({ type: 'varchar', length: 24 })
    category!: ReportCategory;

    @Column({ type: 'varchar', length: 16, default: 'received' })
    status!: ReportStatus;

    /** The message shown, while it still exists. Nulled by the foreign key when it is deleted. */
    @Column({ name: 'message_id', type: 'uuid', nullable: true })
    messageId!: string | null;

    /** The plaintext the reporter opened. Null together with the two below, or present with them. */
    @Column({ type: 'text', nullable: true })
    disclosed!: string | null;

    @Column({ name: 'disclosed_key', type: 'text', nullable: true })
    disclosedKey!: string | null;

    @Column({ name: 'disclosed_at', type: 'timestamptz', nullable: true })
    disclosedAt!: Date | null;

    /** The file of the voice message disclosed, kept for the staff whatever becomes of the message. */
    @Column({ name: 'voice_id', type: 'uuid', nullable: true })
    voiceId!: string | null;

    /** The file of the photo, video or file message disclosed, kept for the staff the same way. */
    @Column({ name: 'file_id', type: 'uuid', nullable: true })
    fileId!: string | null;

    /** What the reporter wrote in their own words, if anything: what a category alone cannot say. */
    @Column({ type: 'text', nullable: true })
    details!: string | null;

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'against', referencedColumnName: 'id' })
    accused!: Relation<User>;

    @ManyToOne(() => Message, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'message_id', referencedColumnName: 'id' })
    message!: Message | null;

    @ManyToOne(() => VoiceNote, { nullable: true })
    @JoinColumn({ name: 'voice_id', referencedColumnName: 'id' })
    voice!: VoiceNote | null;

    @ManyToOne(() => ChatFile, { nullable: true })
    @JoinColumn({ name: 'file_id', referencedColumnName: 'id' })
    file!: ChatFile | null;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'reporter', referencedColumnName: 'id' })
    filedBy!: Relation<User>;
}
