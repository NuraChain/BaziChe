import { BadRequestError, ConflictError, ForbiddenError, HttpError, NotFoundError } from '@azerothjs/http';
import { In, IsNull, type DataSource, type EntityManager } from 'typeorm';

import { EDIT_HOURS } from './edits.ts';
import { MESSAGE_REFUSALS } from './refusals.ts';
import { FILE_REACHED_BY_ME, fileNamed } from './file-rules.ts';
import {
    FILE_DAY_BYTES,
    FILE_HOLD_MINUTES,
    FILE_PENDING_MOST,
    FILE_REFUSALS,
    FILE_SEALED_LEAST,
    FILE_ALBUM_LEAST,
    FILE_ALBUM_MOST,
    FILE_SEALED_MOST,
    type FileAs,
    type FileRefusal
} from './files.ts';
import type { Franking } from './franking.ts';
import { MEDIA_PAGE, THREAD_PAGE, type MediaKind } from './pages.ts';
import {
    VOICE_DAY_BYTES,
    VOICE_FILE_LEAST,
    VOICE_FILE_MOST,
    VOICE_HOLD_MINUTES,
    VOICE_PENDING_MOST,
    VOICE_REFUSALS,
    type VoiceRefusal
} from './voice.ts';

import { cursorFor, cursorOf, instantOf, keyOf, keysetAfter, olderThan, type Keyed } from '../../core/lib/keyset.ts';
import { firstRow, rowsOf } from '../../core/lib/rows.ts';
import { ChatFile } from '../../entities/chat-file.entity.ts';
import { ConversationMember } from '../../entities/conversation-member.entity.ts';
import { ConversationPin } from '../../entities/conversation-pin.entity.ts';
import { Conversation } from '../../entities/conversation.entity.ts';
import { Device } from '../../api/devices/entities/device.entity.ts';
import { Table } from '../../entities/table.entity.ts';
import { Message, type MessageKind } from '../../entities/message.entity.ts';
import { User } from '../../api/auth/entities/user.entity.ts';
import { VoiceNote } from '../../entities/voice-note.entity.ts';
import { VoicePlay } from '../../entities/voice-play.entity.ts';
import type { MessageRefusal } from '../../api/friends/friends.policy.ts';
import type { SocialService } from '../../api/friends/friends.service.ts';
import { GROUP_REFUSALS } from '../../api/groups/groups.refusals.ts';
import { PINS_MOST, SWITCH_COLUMNS, SWITCHES, mayIn, type GroupRight, type GroupRole } from '../../api/groups/groups.roles.ts';

export interface ConversationRow
{
    id: string;
    kind: 'direct' | 'group' | 'game';

    /** The group's SLUG, because that is what the wire names a group by. Null for every other kind. */
    group_slug: string | null;
    table_id: string | null;
    game: string | null;
    title: string | null;
    pinned: boolean;
    last_read_at: Date;
    members: string[];
    unread: number;
    last_id: string | null;
    last_kind: MessageKind | null;
    last_body: string | null;
    last_payload: Record<string, unknown> | null;
    last_from: string | null;
    last_sender_account_id: string | null;
    last_at: Date | null;
    last_epoch: number | null;
    last_seq: string | null;
    last_iv: string | null;
    last_sender_device_id: string | null;
    last_signature: string | null;
    last_client_at: Date | null;

    /** The last line is mine and somebody else has read up to it. */
    last_seen: boolean | null;
    last_commitment: string | null;
    last_frank: string | null;
    last_expires_at: Date | null;
    last_voice_id: string | null;
    last_file_id: string | null;
    last_file_as: FileAs | null;
    last_album_id: string | null;

    /** When the room last moved, in microseconds since 1970, and 0 for a room nothing was said in. */
    last_key: string;

    /** The newest edit of the last line by whoever wrote it, envelope and all, or nulls for none. */
    edit_id: string | null;
    edit_body: string | null;
    edit_at: Date | null;
    edit_epoch: number | null;
    edit_seq: string | null;
    edit_iv: string | null;
    edit_sender_device_id: string | null;
    edit_signature: string | null;
    edit_client_at: Date | null;
    edit_commitment: string | null;
    edit_expires_at: Date | null;

    /** How long a message in this room lasts, in seconds. Null is off. */
    expire_after: number | null;
    quiet: boolean;
}

export interface MessageRow
{
    id: string;
    conversation_id: string;
    kind: MessageKind;
    body: string | null;
    payload: Record<string, unknown> | null;
    sender: string | null;
    sender_account_id: string | null;
    created_at: Date;

    /** When this stops existing. Null on anything that does not. */
    expires_at: Date | null;

    /** The envelope. Every field together on a sealed message, every field null on a line. */
    epoch: number | null;
    seq: string | null;
    iv: string | null;
    sender_device_id: string | null;
    signature: string | null;
    client_at: Date | null;
    commitment: string | null;

    /** The server's own MAC. Never sent to a client - it is only ever checked here. */
    frank: string | null;
    target_id: string | null;

    /** The file a voice message plays. */
    voice_id: string | null;

    /** The file a photo, a video or a file message names. */
    file_id: string | null;

    /** What that file was sent as, in the clear for the gallery; the sealed document says it again. */
    file_as: FileAs | null;

    /** The album its sender sent it in, a photo or a video alone; every item's document names it again. */
    album_id: string | null;

    /** Mine, and read by somebody else in the room. Only the history read asks. */
    seen?: boolean | null;

    /** A voice message the reader has played. Only the history read asks. */
    played?: boolean | null;

    /** A voice message of the reader's that somebody else has played. Only the history read asks. */
    heard?: boolean | null;
}

/** What a client states when it sends something sealed. */
export interface SealedInput
{
    id: string;
    kind: 'text' | 'voice' | 'file' | 'reaction' | 'edit';
    target?: string;

    /** The file a voice message names, which its sealed document names again. */
    voice?: string;

    /** The file a photo, a video or a file message names, which its sealed document names again. */
    file?: string;

    /** What that file is sent as, in the clear for the gallery; a file message states it. */
    fileAs?: FileAs;
    epoch: number;
    seq: number;
    iv: string;
    body: string;
    senderDeviceId: string;
    signature: string;
    clientAt: string;
    commitment: string;

    /** Epoch milliseconds, or 0 for a message that does not expire. Signed, so it cannot be moved. */
    expiresAt: number;
}

/** Which rows each list of the gallery holds: each its own partial index. */
const SHOWN_AS: Record<MediaKind, string> = {
    media: `x.file_as in ('photo', 'video')`,
    files: `x.file_as = 'file'`,
    voice: `x.kind = 'voice'`
};

/** How many messages one page of history carries. */
export const PAGE = THREAD_PAGE;

export const LIST_PAGE = 60;

const ACTIVITY = `coalesce(last.created_at, timestamptz 'epoch')`;

/**
 * How far a message's signed expiry may sit from the room's rule.
 *
 * A sender computes `clientAt + expireAfter` on its own clock, and the setting can change between a
 * client reading it and pressing send. A minute absorbs both without letting anybody choose a
 * materially different lifetime for their own words.
 */
const EXPIRY_SLACK_MS = 60_000;

/**
 * The pair key a direct conversation is unique on.
 *
 * Sorted, so (a,b) and (b,a) are the same string and the unique index can arbitrate. Built here
 * and nowhere else: a second spelling of this function is a second conversation for a pair that
 * already has one.
 */
export function pairKeyOf(a: string, b: string)
{
    return a < b ? `${ a }:${ b }` : `${ b }:${ a }`;
}

/**
 * Whether a path parameter could be a conversation id at all.
 *
 * Checked BEFORE it reaches a query. Postgres coerces the parameter to uuid and raises 22P02 on
 * anything else, which surfaces as a 500 - so any visitor could turn a typed url into a server
 * error. A shape that cannot be an id answers exactly as an id that is not there.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const refused = (word: VoiceRefusal, message: string) => new HttpError(VOICE_REFUSALS[word], message, { code: word });

/** A block is said as one; every other refusal reads as a door closed to strangers, which names nobody's age. */
const messageRefused = (refusal: MessageRefusal) =>
    (refusal === 'blocked'
        ? new HttpError(MESSAGE_REFUSALS['message-blocked'], 'You cannot reach that account.', { code: 'message-blocked' })
        : new HttpError(MESSAGE_REFUSALS['message-closed'], 'They are not taking messages from people they have not added.', { code: 'message-closed' }));

/**
 * The reader may hear the voice file `v`: they uploaded it, or they are in a room holding a live
 * message that names it with no block between them and another member there, which is the rule every
 * read of a room applies. The same question decides who fetches a file and which file a send may
 * name, so a forward references a file rather than copying it.
 */
const reachedBy = (column: 'voice_id') => `(v.uploader_id = :me or exists (
    select 1
    from messages named
    join conversation_members seat on seat.conversation_id = named.conversation_id and seat.user_id = :me
    where named.${ column } = v.id
      and (named.expires_at is null or named.expires_at > now())
      and not exists (select 1
                        from conversation_members other
                        join blocks b on (b.user_id = :me and b.blocked_id = other.user_id)
                                      or (b.user_id = other.user_id and b.blocked_id = :me)
                       where other.conversation_id = named.conversation_id and other.user_id <> :me)))`;

const HEARD_BY_ME = reachedBy('voice_id');

const fileRefused = (word: FileRefusal, message: string) => new HttpError(FILE_REFUSALS[word], message, { code: word });

/** The longest sealed body a message keeps: a file's document carries a thumb and a caption beside its key. */
const bodyMost = (kind: SealedInput['kind']) => (kind === 'file' ? 16_000 : 8000);

/** What one account may upload. A spec passes smaller ones, to reach a limit without uploading 200 MiB. */
export interface VoiceLimits
{
    dayBytes: number;
    pending: number;
}

/**
 * What a group says about an act in its thread, asked inside the chat's own transaction.
 *
 * Each takes the group's row first, as every change to a group does, so a role taken away a moment
 * earlier is a role this act no longer has, and only then does the chat take the rows it changes.
 */
export interface GroupGate
{
    /** Refuses whoever may not pin in the group, and answers how a change is written into its log. */
    pinGate(tx: EntityManager, me: string, groupId: string): Promise<(pinned: boolean, messageId: string) => Promise<void>>;

    /** Refuses whoever may not take that author's line away, and writes it into the log. */
    deleteGate(tx: EntityManager, me: string, groupId: string, authorId: string, messageId: string): Promise<void>;
}

/** A line pinned at the head of its room, as the first page of its thread carries it. */
export type PinRow = MessageRow & { pinned_by: string | null; pinned_at: Date };

export function createChatService(
    db: DataSource,
    social: SocialService,
    franking: Franking,
    voice: VoiceLimits = { dayBytes: VOICE_DAY_BYTES, pending: VOICE_PENDING_MOST },
    files: VoiceLimits = { dayBytes: FILE_DAY_BYTES, pending: FILE_PENDING_MOST }
)
{
    const envelope = () => db.getRepository(Message)
        .createQueryBuilder('x')
        .leftJoin(User, 'su', 'su.id = x.sender_id')
        .select('x.id', 'id')
        .addSelect('x.conversation_id', 'conversation_id')
        .addSelect('x.kind', 'kind')
        .addSelect('x.body', 'body')
        .addSelect('x.payload', 'payload')
        .addSelect('x.created_at', 'created_at')
        .addSelect('su.handle', 'sender')
        .addSelect('x.sender_id', 'sender_account_id')
        .addSelect('x.epoch', 'epoch')
        .addSelect('x.seq', 'seq')
        .addSelect('x.iv', 'iv')
        .addSelect('x.sender_device_id', 'sender_device_id')
        .addSelect('x.signature', 'signature')
        .addSelect('x.client_at', 'client_at')
        .addSelect('x.commitment', 'commitment')
        .addSelect('x.frank', 'frank')
        .addSelect('x.expires_at', 'expires_at')
        .addSelect('x.target_id', 'target_id')
        .addSelect('x.voice_id', 'voice_id')
        .addSelect('x.file_id', 'file_id')
        .addSelect('x.file_as', 'file_as')
        .addSelect('x.album_id', 'album_id');

    /**
     * The membership row, which IS the authorisation.
     *
     * Every read and every write starts here. A conversation you are not in does not 404 and it
     * does not 403 differently depending on whether it exists - both would tell somebody probing
     * ids which ones are real.
     */
    const membership = async (me: string, conversationId: string): Promise<{ pinned: boolean; last_read_at: Date } | null> =>
    {
        if (!UUID.test(conversationId))
        {
            return null;
        }
        const row = await db.getRepository(ConversationMember).findOne({
            select: { pinned: true, lastReadAt: true },
            where: { conversationId, userId: me }
        });
        return row === null ? null : { pinned: row.pinned, last_read_at: row.lastReadAt };
    };

    /**
     * Membership AND reachability.
     *
     * A block does not remove the membership row - unblocking has to give the thread back - so it
     * is checked here instead, and it answers exactly as a conversation that does not exist. Any
     * other answer tells somebody whether the person who blocked them is still in there.
     */
    const mustBeMember = async (me: string, conversationId: string) =>
    {
        const row = await membership(me, conversationId);
        if (row === null)
        {
            throw new NotFoundError('No conversation with that id.');
        }

        const blocked = await db.query(
            `select 1
             from conversation_members other
             join blocks b on (b.user_id = $2 and b.blocked_id = other.user_id)
                           or (b.user_id = other.user_id and b.blocked_id = $2)
             where other.conversation_id = $1 and other.user_id <> $2
             limit 1`,
            [conversationId, me]
        );
        if (rowsOf(blocked).length > 0)
        {
            throw new NotFoundError('No conversation with that id.');
        }
        return row;
    };

    /**
     * The members of a conversation, with both directions of a block removed.
     *
     * The same rule `mustBeMember` and `list` apply, spelled once: a block hides the thread, not
     * only the person. A realtime fan-out that recomputed membership for itself would be a third
     * copy, and the one that decides who is TOLD about a message is the worst place for a copy to
     * drift.
     *
     * A malformed id answers `[]` rather than reaching a uuid comparison - Postgres raises 22P02,
     * which a nudge would turn into a 500 on a path nobody is watching.
     */
    const recipients = async (conversationId: string): Promise<string[]> =>
    {
        if (!UUID.test(conversationId))
        {
            return [];
        }

        const rows = await db.query(
            `select cm.user_id
             from conversation_members cm
             where cm.conversation_id = $1
               and not exists (select 1
                                 from conversation_members other
                                 join blocks b on (b.user_id = cm.user_id and b.blocked_id = other.user_id)
                                               or (b.user_id = other.user_id and b.blocked_id = cm.user_id)
                                where other.conversation_id = cm.conversation_id
                                  and other.user_id <> cm.user_id)`,
            [conversationId]
        );
        return rowsOf<{ user_id: string }>(rows).map((row) => row.user_id);
    };

    /**
     * What a group lets this member put into its conversation: the one place the chat asks the
     * group. A line needs the group's `send`, a voice message its `media` too, and an edit is a line;
     * a reaction is let through, muted or not. Nothing to ask in a conversation that is no group's.
     */
    const mustSayInGroup = async (me: string, conversationId: string, kind: 'text' | 'voice' | 'file' | 'reaction' | 'edit') =>
    {
        if (kind === 'reaction')
        {
            return;
        }

        const row = firstRow<Record<string, boolean> & { role: GroupRole | null; rights: GroupRight[] | null; muted: boolean; until: Date | null }>(await db.query(
            `select ${ SWITCHES.map((key) => `g.${ SWITCH_COLUMNS[key] }`).join(', ') }, gm.role, gm.rights,
                    exists (select 1 from group_mutes m where m.group_id = g.id and m.user_id = $2 and (m.until is null or m.until > now())) as muted,
                    (select m.until from group_mutes m where m.group_id = g.id and m.user_id = $2 and (m.until is null or m.until > now())) as until
               from conversations c
               join groups g on g.id = c.group_id
               left join group_members gm on gm.group_id = g.id and gm.user_id = $2
              where c.id = $1 and c.kind = 'group'`,
            [conversationId, me]
        ));

        if (row === null)
        {
            return;
        }

        const switches = Object.fromEntries(SWITCHES.map((key) => [key, row[SWITCH_COLUMNS[key]] === true])) as Record<typeof SWITCHES[number], boolean>;
        const standing = { role: row.role, rights: row.rights, muted: row.muted };

        if (row.muted)
        {
            throw new HttpError(GROUP_REFUSALS['group-muted'], 'You are muted in this group.', {
                code: 'group-muted',
                details: row.until === null ? {} : { until: row.until.toISOString() }
            });
        }
        if (!mayIn(standing, switches, 'send'))
        {
            throw new HttpError(GROUP_REFUSALS['group-quiet'], 'Only the group\'s admins can write here.', { code: 'group-quiet' });
        }
        if ((kind === 'voice' || kind === 'file') && !mayIn(standing, switches, 'media'))
        {
            throw new HttpError(GROUP_REFUSALS['group-no-media'], 'Only the group\'s admins can send that here.', { code: 'group-no-media' });
        }
    };

    const hears = (me: string, id: string) => UUID.test(id) && db.getRepository(VoiceNote)
        .createQueryBuilder('v')
        .where('v.id = :id', { id })
        .andWhere(HEARD_BY_ME, { me })
        .getExists();

    const reaches = (me: string, id: string) => UUID.test(id) && db.getRepository(ChatFile)
        .createQueryBuilder('v')
        .where('v.id = :id', { id })
        .andWhere(FILE_REACHED_BY_ME, { me })
        .getExists();

    /**
     * Deletes the files no message names any more, among those given. Inside the caller's
     * transaction, after whatever stopped naming them, so a file a forward still names stays.
     */
    const letGo = async (tx: EntityManager, ids: readonly string[], fileIds: readonly string[] = []) =>
    {
        if (ids.length > 0)
        {
            await tx.getRepository(VoiceNote)
                .createQueryBuilder()
                .delete()
                .where('id in (:...ids)', { ids: [...ids] })
                .andWhere('not exists (select 1 from messages m where m.voice_id = voice_notes.id)')
                .andWhere('not exists (select 1 from reports r where r.voice_id = voice_notes.id)')
                .execute();
        }

        if (fileIds.length > 0)
        {
            await tx.getRepository(ChatFile)
                .createQueryBuilder()
                .delete()
                .where('id in (:...ids)', { ids: [...fileIds] })
                .andWhere(`not ${ fileNamed('chat_files') }`)
                .execute();
        }
    };

    /** One person's handle, which two message builders both want and neither owns. */
    const handleOf = async (userId: string) =>
    {
        const row = await db.getRepository(User).findOne({ select: { handle: true }, where: { id: userId } });
        return row?.handle ?? null;
    };

    /**
     * Every conversation this account is seated in.
     *
     * For the key schedule rather than for reading: confirming a device or revoking one changes who
     * a conversation may be sealed to, and everybody with that thread open has to find out. It is
     * deliberately unfiltered by blocks - a blocked pair still shares an epoch, and a client that
     * was not told to re-read would go on sealing to a device that is no longer eligible.
     */
    const seatedIn = async (userId: string): Promise<string[]> =>
    {
        const rows = await db.getRepository(ConversationMember).find({
            select: { conversationId: true },
            where: { userId }
        });
        return rows.map((row) => row.conversationId);
    };

    /**
     * Every rule a sealed message is held to, asked before anything is written, and what it is stored
     * as: one message, or each photo and video of an album before any of them is.
     */
    const prepare = async (me: string, conversationId: string, deviceId: string | null, input: SealedInput) =>
    {
        await mustBeMember(me, conversationId);

        const quiet = await db.getRepository(Conversation)
            .createQueryBuilder('c')
            .innerJoin(Table, 't', 't.id = c.table_id')
            .where('c.id = :conversationId', { conversationId })
            .andWhere('t.chat = false')
            .getExists();

        if (quiet)
        {
            throw new ForbiddenError('Chat is off at this table.');
        }

        await mustSayInGroup(me, conversationId, input.kind);

        // The device has to be THIS ACCOUNT's and unrevoked. It used to have to be
        // the one bound to this session, which sounds stricter and was in practice a lockout:
        // `sessions.device_id` is written only by an enrolment, so signing out and back in left
        // a browser with perfectly good keys unable to send at all - and never offered the
        // enrolment that would fix it, because its keyring is not empty.
        //
        // Nothing is given up. This check is defence in depth; the barrier that actually decides
        // authorship is the per-message SIGNATURE, which every recipient verifies against the
        // named device's published key. A caller naming a device it cannot sign for produces a
        // message that fails to open for everybody, including itself.
        const owned = await db.getRepository(Device).existsBy({ id: input.senderDeviceId, userId: me, revokedAt: IsNull() });

        if (!owned)
        {
            throw new ForbiddenError('That is not a device this account can seal with.');
        }

        if (deviceId !== null && deviceId !== input.senderDeviceId)
        {
            throw new ForbiddenError('A message has to name the device that is sending it.');
        }

        const clean = input.body.trim();
        if (clean === '')
        {
            throw new BadRequestError('A message needs a body.');
        }

        if ((input.kind === 'text' || input.kind === 'voice' || input.kind === 'file') && input.target !== undefined)
        {
            throw new BadRequestError('A message is not about another message; a reaction or an edit is.');
        }

        if (input.kind !== 'voice' && input.voice !== undefined)
        {
            throw new BadRequestError('Only a voice message names a voice file.');
        }

        if (input.kind === 'voice' && !await hears(me, input.voice ?? ''))
        {
            throw refused('voice-missing', 'There is no voice recording of yours with that id.');
        }

        if (input.kind !== 'file' && (input.file !== undefined || input.fileAs !== undefined))
        {
            throw new BadRequestError('Only a photo, a video or a file message names a file.');
        }

        if (input.kind === 'file' && input.fileAs === undefined)
        {
            throw new BadRequestError('A file message says whether it is a photo, a video or a file.');
        }

        // A sender may name a file they may fetch: their own upload, or one a live message in a
        // room of theirs names, which is what a forward is.
        if (input.kind === 'file' && !await reaches(me, input.file ?? ''))
        {
            throw fileRefused('file-missing', 'There is no file of yours with that id.');
        }

        // Refused rather than cut: a file's document cut short opens as nothing for everybody.
        if (input.kind === 'file' && clean.length > bodyMost(input.kind))
        {
            throw new BadRequestError('That message is too long to keep.');
        }

        if (input.kind === 'reaction')
        {
            const target = input.target ?? '';

            const found = UUID.test(target) && await db.getRepository(Message)
                .createQueryBuilder('t')
                .where('t.id = :target', { target })
                .andWhere('t.conversation_id = :conversationId', { conversationId })
                .andWhere('t.kind in (:...kinds)', { kinds: ['text', 'voice', 'file'] })
                .andWhere('(t.expires_at is null or t.expires_at > now())')
                .getExists();

            if (!found)
            {
                throw new NotFoundError('There is no such message here to react to.');
            }
        }

        // An edit changes words its own sender wrote here, for two days after they were stored,
        // and lasts exactly as long as the line it changes: longer would keep its words after
        // the line was gone, shorter would bring the old words back when it ran out.
        let edited: { expires_at: Date | null } | undefined;

        if (input.kind === 'edit')
        {
            const target = input.target ?? '';

            edited = UUID.test(target)
                ? await db.getRepository(Message)
                    .createQueryBuilder('t')
                    .select('t.expires_at', 'expires_at')
                    .where('t.id = :target', { target })
                    .andWhere('t.conversation_id = :conversationId', { conversationId })
                    .andWhere('t.kind = :kind', { kind: 'text' })
                    .andWhere('t.sender_id = :me', { me })
                    .andWhere('t.created_at > now() - make_interval(hours => :hours)', { hours: EDIT_HOURS })
                    .andWhere('(t.expires_at is null or t.expires_at > now())')
                    .getRawOne<{ expires_at: Date | null }>()
                : undefined;

            if (edited === undefined)
            {
                throw new NotFoundError('There is no line of yours here to edit.');
            }
        }

        if (!Number.isSafeInteger(input.seq) || input.seq < 1)
        {
            throw new BadRequestError('A message needs a sequence number.');
        }

        const clientAt = new Date(input.clientAt);
        if (Number.isNaN(clientAt.getTime()))
        {
            throw new BadRequestError('A message needs the time its sender wrote it.');
        }

        if (input.commitment.trim() === '')
        {
            throw new BadRequestError('A message needs a franking commitment.');
        }

        // Taken from the signed envelope and written down, never decided here. A server that
        // chose this could give a disappearing message a longer life than its sender asked for.
        const expiresAt = input.expiresAt === 0 ? null : new Date(input.expiresAt);

        if (expiresAt !== null && Number.isNaN(expiresAt.getTime()))
        {
            throw new BadRequestError('That is not a time this message could expire at.');
        }

        // And CHECKED against what the room agreed to. The server still never chooses the value,
        // so it still cannot lengthen a message's life; it refuses one the room did not ask for.
        // Without this, expiry is per-sender in practice whatever the design says - and somebody
        // sets sixty seconds on their own messages in a room with expiry off, so their words are
        // gone before anybody can report them and the frank goes with the row.
        const wanted = expiresAt === null ? null : expiresAt.getTime();

        if (edited !== undefined)
        {
            if (wanted !== (edited.expires_at === null ? null : edited.expires_at.getTime()))
            {
                throw new ForbiddenError('An edit lasts exactly as long as the line it changes.');
            }
        }
        else
        {
            const room = await db.getRepository(Conversation).findOne({
                select: { expireAfter: true },
                where: { id: conversationId }
            });

            const agreed = room?.expireAfter ?? null;

            const matchesRoom = agreed === null
                ? wanted === null
                : wanted !== null && Math.abs(wanted - (clientAt.getTime() + agreed * 1000)) <= EXPIRY_SLACK_MS;

            if (!matchesRoom)
            {
                throw new ForbiddenError('That is not how long a message in this conversation lasts.');
            }
        }

        const known = await db.query(
            'select 1 as ok from conversation_epochs where conversation_id = $1 and epoch = $2',
            [conversationId, input.epoch]
        );

        if (firstRow<{ ok: number }>(known) === null)
        {
            throw new NotFoundError('That epoch has not been minted in this conversation.');
        }

        const others = await db.query(
            `select cm.user_id, c.kind
             from conversation_members cm
             join conversations c on c.id = cm.conversation_id
             where cm.conversation_id = $1 and cm.user_id <> $2`,
            [conversationId, me]
        );

        for (const other of rowsOf<{ user_id: string; kind: string }>(others))
        {
            if (other.kind !== 'direct')
            {
                continue;
            }
            const refusal = await social.mayMessage(me, other.user_id);
            if (refusal !== null)
            {
                throw messageRefused(refusal);
            }
        }

        // Stamped on the way in, over the commitment and the context it arrived in. This is the
        // only value in the whole format that is the SERVER's own claim, and the only thing it
        // ever claims is "I saw this" - which is exactly what a report needs and all it needs.
        const frank = franking.frank({
            conversationId,
            messageId: input.id,
            senderAccountId: me,
            senderDeviceId: input.senderDeviceId,
            clientAt: clientAt.getTime(),
            commitment: input.commitment
        });

        return {
            id: input.id,
            conversationId,
            senderId: me,
            kind: input.kind,
            body: clean.slice(0, bodyMost(input.kind)),
            epoch: input.epoch,
            seq: String(input.seq),
            iv: input.iv,
            senderDeviceId: input.senderDeviceId,
            signature: input.signature,
            clientAt,
            commitment: input.commitment,
            frank,
            expiresAt,
            targetId: input.kind === 'reaction' || input.kind === 'edit' ? input.target ?? null : null,
            voiceId: input.kind === 'voice' ? input.voice ?? null : null,
            fileId: input.kind === 'file' ? input.file ?? null : null,
            fileAs: input.kind === 'file' ? input.fileAs ?? null : null
        };
    };

    /** Takes one line away inside a transaction of the caller's: by its author, or by the group's staff. */
    const removeIn = async (tx: EntityManager, me: string, conversationId: string, messageId: string, gate?: GroupGate): Promise<'deleted' | 'withdrawn'> =>
    {
        const messages = tx.getRepository(Message);

        // Whose line it is decides who is asked. Its author takes it away alone; anybody else
        // only in a group, with the group's say, which takes the group's row before this takes
        // the line's. A reaction is never somebody else's to take back.
        const said = await messages.findOne({ select: { senderId: true, kind: true }, where: { id: messageId, conversationId } });
        const author = said?.senderId ?? null;

        if (said !== null && author !== null && author !== me)
        {
            const room = said.kind === 'text' || said.kind === 'voice' || said.kind === 'file'
                ? await tx.getRepository(Conversation).findOne({ select: { groupId: true }, where: { id: conversationId, kind: 'group' } })
                : null;

            if (gate === undefined || room === null || room.groupId === null)
            {
                throw new NotFoundError('No such message of yours here.');
            }
            await gate.deleteGate(tx, me, room.groupId, author, messageId);
        }

        const found = await messages.findOne({
            select: { id: true, kind: true, voiceId: true, fileId: true },
            where: { id: messageId, conversationId, senderId: author === null ? me : author },
            lock: { mode: 'pessimistic_write' }
        });

        if (found === null || (found.kind !== 'text' && found.kind !== 'voice' && found.kind !== 'file' && found.kind !== 'reaction'))
        {
            throw new NotFoundError('No such message of yours here.');
        }

        if (found.kind === 'reaction')
        {
            await messages.delete({ id: messageId });
            return 'withdrawn';
        }

        await messages.delete({ targetId: messageId, kind: In(['reaction', 'edit']) });
        await tx.getRepository(VoicePlay).delete({ messageId });
        await tx.getRepository(ConversationPin).delete({ messageId });
        await messages.update({ id: messageId }, {
            kind: 'deleted',
            body: null,
            iv: null,
            signature: null,
            commitment: null,
            frank: null,
            voiceId: null,
            fileId: null,
            fileAs: null,
            albumId: null
        });
        await letGo(tx, found.voiceId === null ? [] : [found.voiceId], found.fileId === null ? [] : [found.fileId]);

        return 'deleted';
    };

    return {
        membership,
        mustBeMember,
        recipients,
        seatedIn,

        /**
         * Every conversation I am in, each with what the list needs and nothing more.
         *
         * The last message and the unread count come back WITH the row, so opening the app costs
         * one query rather than one per thread. Under `nura-e2ee/v1` the server will not be able
         * to read a message to count it, which is why unread is a comparison against my own
         * watermark rather than anything about the content.
         */
        async list(me: string, cursor: string | null | undefined = null, size = LIST_PAGE): Promise<{ rows: ConversationRow[]; more: boolean; cursor?: string }>
        {
            const after = keysetAfter(cursor);
            const rows = await db.query(
                `select c.id, c.kind, c.table_id, c.game, c.title, c.expire_after,
                        (select g.slug::text from groups g where g.id = c.group_id)      as group_slug,
                        coalesce((select not t.chat from tables t where t.id = c.table_id), false) as quiet,
                        m.pinned, m.last_read_at,
                        -- The cast is load-bearing. handle is citext, and array_agg over it
                        -- yields citext[], whose OID node-pg does not recognise - so the driver
                        -- hands back the raw literal '{alex,sara.k}' as a STRING and the wire
                        -- contract check is what catches it. Casting makes it text[], which the
                        -- driver parses into a real array.
                        (select coalesce(array_agg(u.handle::text order by u.handle), '{}')
                           from conversation_members cm
                           join users u on u.id = cm.user_id
                          where cm.conversation_id = c.id)                              as members,
                        (select count(*)::int from messages x
                          where x.conversation_id = c.id
                            and x.created_at > m.last_read_at
                            and (x.expires_at is null or x.expires_at > now())
                            and x.kind not in ('reaction', 'edit', 'deleted')
                            and (x.sender_id is null or x.sender_id <> $1))             as unread,
                        last.id                                                          as last_id,
                        last.kind                                                        as last_kind,
                        last.body                                                        as last_body,
                        last.payload                                                     as last_payload,
                        last.sender                                                      as last_from,
                        last.sender_account_id                                           as last_sender_account_id,
                        last.created_at                                                  as last_at,
                        last.epoch                                                       as last_epoch,
                        last.seq                                                         as last_seq,
                        last.iv                                                          as last_iv,
                        last.sender_device_id                                            as last_sender_device_id,
                        last.signature                                                   as last_signature,
                        last.client_at                                                   as last_client_at,
                        last.commitment                                                  as last_commitment,
                        last.frank                                                       as last_frank,
                        last.expires_at                                                  as last_expires_at,
                        last.voice_id                                                    as last_voice_id,
                        last.file_id                                                     as last_file_id,
                        last.file_as                                                     as last_file_as,
                        last.album_id                                                    as last_album_id,
                        (last.sender_account_id = $1
                         and last.created_at <= (select max(o.last_read_at) from conversation_members o
                                                  where o.conversation_id = c.id and o.user_id <> $1)) as last_seen,
                        ${ keyOf(ACTIVITY) }                                             as last_key,
                        edit.id                                                          as edit_id,
                        edit.body                                                        as edit_body,
                        edit.created_at                                                  as edit_at,
                        edit.epoch                                                       as edit_epoch,
                        edit.seq                                                         as edit_seq,
                        edit.iv                                                          as edit_iv,
                        edit.sender_device_id                                            as edit_sender_device_id,
                        edit.signature                                                   as edit_signature,
                        edit.client_at                                                   as edit_client_at,
                        edit.commitment                                                  as edit_commitment,
                        edit.expires_at                                                  as edit_expires_at
                 from conversation_members m
                 join conversations c on c.id = m.conversation_id
                 left join lateral (
                     -- The whole envelope, not only the ciphertext: the list renders a preview of
                     -- the last message, and under the sealing that preview is something only this
                     -- browser can produce. A row without its AAD is a row it must refuse to open.
                     select x.id, x.kind, x.body, x.payload, x.created_at, su.handle as sender,
                            x.sender_id as sender_account_id,
                            x.epoch, x.seq, x.iv, x.sender_device_id, x.signature, x.client_at,
                            x.commitment, x.frank, x.expires_at, x.voice_id, x.file_id, x.file_as, x.album_id
                     from messages x
                     left join users su on su.id = x.sender_id
                     where x.conversation_id = c.id
                       -- The same filter the thread read applies. Without it the list shows a
                       -- preview of a message that has run out and the thread does not, which is
                       -- the one place a disappearing message would still be visible.
                       and (x.expires_at is null or x.expires_at > now())
                       and x.kind not in ('reaction', 'edit', 'deleted')
                     order by x.created_at desc, x.id desc
                     limit 1
                 ) last on true
                 left join lateral (
                     -- What the last line says now, when whoever wrote it has changed it. An edit
                     -- never moves the room up the list: the activity above is the line's own time.
                     select e.id, e.body, e.created_at, e.epoch, e.seq, e.iv, e.sender_device_id,
                            e.signature, e.client_at, e.commitment, e.expires_at
                     from messages e
                     where e.target_id = last.id
                       and e.kind = 'edit'
                       and e.sender_id = last.sender_account_id
                       and (e.expires_at is null or e.expires_at > now())
                     order by e.created_at desc, e.id desc
                     limit 1
                 ) edit on true
                 where m.user_id = $1
                   and ($2::uuid is null
                        or (not m.pinned and (${ ACTIVITY }, c.id) < (${ instantOf('$3') }, $2::uuid)))
                   -- A block hides the thread, not just the person. Leaving a direct conversation
                   -- listed after a block means a row in the inbox with somebody you have said
                   -- you do not want to hear from.
                   and not exists (select 1 from conversation_members other
                                    join blocks b on (b.user_id = $1 and b.blocked_id = other.user_id)
                                                  or (b.user_id = other.user_id and b.blocked_id = $1)
                                   where other.conversation_id = c.id and other.user_id <> $1)
                 order by m.pinned desc, ${ ACTIVITY } desc, c.id desc
                 limit $4::int + (case when $2::uuid is null
                                       then (select count(*)::int from conversation_members p where p.user_id = $1 and p.pinned)
                                       else 0 end)`,
                [me, after?.id ?? null, after?.micros ?? null, size + 1]
            );
            const found = rowsOf<ConversationRow>(rows);
            const unpinned = found.filter((row) => !row.pinned);

            if (unpinned.length <= size)
            {
                return { rows: found, more: false };
            }

            const dropped = unpinned[unpinned.length - 1];
            const oldest = unpinned.at(-2);

            return {
                rows: found.filter((row) => row !== dropped),
                more: true,
                ...(oldest === undefined ? {} : { cursor: cursorFor(oldest.last_key, oldest.id) })
            };
        },

        /**
         * One page of history, newest first, walked by KEYSET.
         *
         * `(created_at, id)` rather than an offset: a conversation is being written to from the
         * other end while somebody scrolls up, and an OFFSET page silently repeats or skips a
         * message every time one arrives. The cursor is the last row of the previous page.
         */
        async messages(me: string, conversationId: string, cursor: string | null | undefined, size: number = PAGE): Promise<{ messages: MessageRow[]; hasMore: boolean; reactions: MessageRow[]; edits: MessageRow[]; pins: PinRow[] | null; cursor?: string }>
        {
            await mustBeMember(me, conversationId);

            const after = keysetAfter(cursor);
            // Whether a line of mine was read is the room's newest watermark among the others,
            // compared in Postgres: both are its own microseconds, and a JavaScript date would
            // call a line read by a watermark a few microseconds older than it.
            const query = envelope()
                .addSelect(keyOf('x.created_at'), 'at_key')
                .addSelect(`(x.sender_id = :me and x.created_at <= (select max(o.last_read_at) from conversation_members o where o.conversation_id = x.conversation_id and o.user_id <> :me))`, 'seen')
                .addSelect(`(x.kind = 'voice' and exists (select 1 from voice_plays p where p.message_id = x.id and p.user_id = :me))`, 'played')
                .addSelect(`(x.kind = 'voice' and x.sender_id = :me and exists (select 1 from voice_plays p where p.message_id = x.id and p.user_id <> :me))`, 'heard')
                .where('x.conversation_id = :conversationId', { conversationId, me })
                .andWhere(`x.kind not in ('reaction', 'edit')`)
                .andWhere('(x.expires_at is null or x.expires_at > now())');

            if (after !== null)
            {
                query.andWhere(olderThan('x.created_at', 'x.id'), after);
            }

            const page = await query
                .orderBy('x.created_at', 'DESC')
                .addOrderBy('x.id', 'DESC')
                .limit(size + 1)
                .getRawMany<MessageRow & Keyed>();
            const hasMore = page.length > size;
            const shown = page.slice(0, size).reverse();

            // Only the first page: a page further back is read for its lines, and the pins are the
            // head of the room, which the first page is.
            const pins = after !== null ? null : await envelope()
                .innerJoin(ConversationPin, 'p', 'p.message_id = x.id and p.conversation_id = x.conversation_id')
                .leftJoin(User, 'pu', 'pu.id = p.pinned_by')
                .addSelect('pu.handle', 'pinned_by')
                .addSelect('p.created_at', 'pinned_at')
                .where('x.conversation_id = :conversationId', { conversationId })
                .andWhere(`x.kind in ('text', 'voice', 'file')`)
                .andWhere('(x.expires_at is null or x.expires_at > now())')
                .orderBy('p.created_at', 'DESC')
                .addOrderBy('x.id', 'DESC')
                .limit(PINS_MOST)
                .getRawMany<PinRow>();

            const texts = [...new Set([...shown, ...(pins ?? [])].filter((row) => row.kind === 'text').map((row) => row.id))];
            const said = shown.filter((row) => row.kind === 'text' || row.kind === 'voice' || row.kind === 'file').map((row) => row.id);

            const reactions = said.length === 0 ? [] : await envelope()
                .where('x.target_id in (:...said)', { said })
                .andWhere('x.kind = :kind', { kind: 'reaction' })
                .andWhere('(x.expires_at is null or x.expires_at > now())')
                .orderBy('x.created_at', 'ASC')
                .addOrderBy('x.id', 'ASC')
                .getRawMany<MessageRow>();

            // The newest edit of each line, and only from whoever wrote the line: every reader
            // checks that again from the signatures, and a line edited fifty times is one row.
            const edits = texts.length === 0 ? [] : await envelope()
                .distinctOn(['x.target_id'])
                .where('x.target_id in (:...texts)', { texts })
                .andWhere('x.kind = :kind', { kind: 'edit' })
                .andWhere('x.sender_id = (select t.sender_id from messages t where t.id = x.target_id)')
                .andWhere('(x.expires_at is null or x.expires_at > now())')
                .orderBy('x.target_id', 'ASC')
                .addOrderBy('x.created_at', 'DESC')
                .addOrderBy('x.id', 'DESC')
                .getRawMany<MessageRow>();

            return { messages: shown, hasMore, reactions, edits, pins, ...cursorOf(page, size) };
        },

        /**
         * Stores something sealed, if the policy allows it.
         *
         * A direct conversation asks `mayMessage` about the OTHER member on every send, not only
         * when the thread was opened: somebody can turn strangers off, or block you, while a
         * thread you already have open is sitting there.
         *
         * What this does NOT do is check the signature. The only thing that would prove is that
         * the client which sent the message could also make it, which was never in question, and
         * the recipient has to verify for itself regardless - a server that vouched for a
         * signature would be a server the recipient was trusting about the one fact it must not.
         *
         * The device is the SESSION's, resolved by the caller, and the envelope has to name it. A
         * message claiming to come from another of the account's devices is refused rather than
         * stored: a device signs its own words, and accepting one device's word about another's is
         * the shape of every re-attribution the AAD exists to bind.
         */
        async send(me: string, conversationId: string, deviceId: string | null, input: SealedInput): Promise<MessageRow>
        {
            const values = await prepare(me, conversationId, deviceId, input);

            let inserted;

            try
            {
                inserted = await db.getRepository(Message)
                    .createQueryBuilder()
                    .insert()
                    .values(values)
                    .returning('*')
                    .execute();
            }
            catch (error)
            {
                // Either this device reused a number inside the epoch or it reused a message id.
                // Both mean the same thing to the sender - the counter it is working from is stale
                // - and both are recoverable by reading the epoch again and resending once.
                if ((error as { code?: string }).code === '23505')
                {
                    throw new ConflictError('That message number has already been used. Read the epoch again and resend.');
                }
                throw error;
            }

            const message = (inserted.raw as Omit<MessageRow, 'sender' | 'sender_account_id'>[])[0];

            // Saying something is reading it. Without this the sender's own line comes back as
            // unread to them on the next list.
            await db.query(
                'update conversation_members set last_read_at = greatest(last_read_at, $3) where conversation_id = $1 and user_id = $2',
                [conversationId, me, message.created_at]
            );

            return {
                ...message,
                sender: await handleOf(me),
                sender_account_id: me
            };
        },

        /**
         * Two to ten photos and videos sent together (MS-D46): each its own sealed message naming its
         * file, held to every rule one is, and written in one transaction under the album id its
         * sender chose, each at its own instant so the thread keeps them in the order they were chosen.
         */
        async sendAlbum(me: string, conversationId: string, deviceId: string | null, album: string, inputs: readonly SealedInput[]): Promise<MessageRow[]>
        {
            if (!UUID.test(album) || inputs.length < FILE_ALBUM_LEAST || inputs.length > FILE_ALBUM_MOST)
            {
                throw new BadRequestError('An album is two to ten photos and videos.');
            }

            if (inputs.some((one) => one.kind !== 'file' || (one.fileAs !== 'photo' && one.fileAs !== 'video')))
            {
                throw new BadRequestError('An album holds photos and videos alone.');
            }

            if (new Set(inputs.map((one) => one.id)).size !== inputs.length)
            {
                throw new BadRequestError('Every photo and video of an album is a message of its own.');
            }

            const values: Awaited<ReturnType<typeof prepare>>[] = [];

            for (const input of inputs)
            {
                values.push(await prepare(me, conversationId, deviceId, input));
            }

            let rows: Omit<MessageRow, 'sender' | 'sender_account_id'>[];

            try
            {
                rows = await db.transaction(async (tx) =>
                {
                    if (await tx.getRepository(Message).existsBy({ albumId: album }))
                    {
                        throw new ConflictError('That album has been sent already.');
                    }

                    const written: Omit<MessageRow, 'sender' | 'sender_account_id'>[] = [];

                    for (const value of values)
                    {
                        const inserted = await tx.getRepository(Message)
                            .createQueryBuilder()
                            .insert()
                            .values({ ...value, albumId: album, createdAt: () => 'clock_timestamp()' })
                            .returning('*')
                            .execute();

                        written.push((inserted.raw as Omit<MessageRow, 'sender' | 'sender_account_id'>[])[0]);
                    }

                    await tx.getRepository(ConversationMember)
                        .createQueryBuilder()
                        .update()
                        .set({ lastReadAt: () => 'greatest(last_read_at, :at)' })
                        .where('conversation_id = :conversationId and user_id = :me', { conversationId, me })
                        .setParameter('at', written.at(-1)?.created_at)
                        .execute();

                    return written;
                });
            }
            catch (error)
            {
                if ((error as { code?: string }).code === '23505')
                {
                    throw new ConflictError('That message number has already been used. Read the epoch again and resend.');
                }
                throw error;
            }

            const sender = await handleOf(me);

            return rows.map((row) => ({ ...row, sender, sender_account_id: me }));
        },

        /**
         * Takes away every photo and video of an album at once, as its sender or the group's staff
         * may take away one, in one transaction: an album is never left half there.
         */
        async removeAlbum(me: string, conversationId: string, album: string, gate?: GroupGate)
        {
            await mustBeMember(me, conversationId);

            const items = UUID.test(album)
                ? await db.getRepository(Message).find({
                    select: { id: true },
                    where: { conversationId, albumId: album, kind: 'file' },
                    order: { createdAt: 'ASC', id: 'ASC' }
                })
                : [];

            if (items.length === 0)
            {
                throw new NotFoundError('No such album here.');
            }

            await db.transaction(async (tx) =>
            {
                for (const item of items)
                {
                    await removeIn(tx, me, conversationId, item.id, gate);
                }
            });
        },

        /**
         * A conversation's photos and videos, its files or its voice messages, newest first, a page at
         * a time by the microsecond keyset (MS-D25): the sealed rows the thread reads, found by what
         * each was sent as, which every reader opens for itself.
         */
        async media(me: string, conversationId: string, kind: MediaKind, cursor: string | null | undefined): Promise<{ messages: MessageRow[]; cursor?: string }>
        {
            await mustBeMember(me, conversationId);

            const after = keysetAfter(cursor);
            const query = envelope()
                .addSelect(keyOf('x.created_at'), 'at_key')
                .where('x.conversation_id = :conversationId', { conversationId })
                .andWhere(SHOWN_AS[kind])
                .andWhere('(x.expires_at is null or x.expires_at > now())');

            if (after !== null)
            {
                query.andWhere(olderThan('x.created_at', 'x.id'), after);
            }

            const page = await query
                .orderBy('x.created_at', 'DESC')
                .addOrderBy('x.id', 'DESC')
                .limit(MEDIA_PAGE + 1)
                .getRawMany<MessageRow & Keyed>();

            return { messages: page.slice(0, MEDIA_PAGE), ...cursorOf(page, MEDIA_PAGE) };
        },

        async remove(me: string, conversationId: string, messageId: string, gate?: GroupGate): Promise<'deleted' | 'withdrawn'>
        {
            await mustBeMember(me, conversationId);

            if (!UUID.test(messageId))
            {
                throw new NotFoundError('No such message of yours here.');
            }

            return db.transaction((tx) => removeIn(tx, me, conversationId, messageId, gate));
        },

        /**
         * Pins a line for everybody in the room, or takes its pin away: a line of words, a voice
         * message or a file still alive, never at a table, twenty at most. In a direct chat either
         * person may; in a group the group says who may, and its log says who did. Answers whether
         * anything moved.
         */
        async pin(me: string, conversationId: string, messageId: string, pinned: boolean, gate?: GroupGate)
        {
            await mustBeMember(me, conversationId);

            return db.transaction(async (tx) =>
            {
                const rooms = tx.getRepository(Conversation);
                const room = await rooms.findOne({ select: { id: true, kind: true, groupId: true }, where: { id: conversationId } });

                if (room === null || room.kind === 'game')
                {
                    throw new NotFoundError('No such message here.');
                }

                const log = room.kind === 'group' && room.groupId !== null ? await gate?.pinGate(tx, me, room.groupId) : null;
                if (log === undefined)
                {
                    throw new NotFoundError('No such message here.');
                }

                // The room's row, so two pins at once count one after the other. NO KEY UPDATE, so a
                // line being written into the room, which holds the row by its key, is not waited on.
                await rooms.findOne({ select: { id: true }, where: { id: conversationId }, lock: { mode: 'for_no_key_update' } });

                const pins = tx.getRepository(ConversationPin);

                if (pinned)
                {
                    const line = UUID.test(messageId)
                        ? await tx.getRepository(Message).createQueryBuilder('x')
                            .select('x.id', 'id')
                            .where('x.id = :messageId', { messageId })
                            .andWhere('x.conversation_id = :conversationId', { conversationId })
                            .andWhere(`x.kind in ('text', 'voice', 'file')`)
                            .andWhere('(x.expires_at is null or x.expires_at > now())')
                            .getRawOne<{ id: string }>()
                        : undefined;

                    if (line === undefined)
                    {
                        throw new NotFoundError('No such message here.');
                    }
                    if (await pins.existsBy({ conversationId, messageId }))
                    {
                        return false;
                    }
                    if (await pins.countBy({ conversationId }) >= PINS_MOST)
                    {
                        throw new HttpError(409, 'A conversation holds twenty pinned messages at most. Unpin one first.', { code: 'pins-full' });
                    }
                    await pins.insert({ conversationId, messageId, pinnedBy: me });
                }
                else
                {
                    const gone = UUID.test(messageId) ? await pins.delete({ conversationId, messageId }) : null;
                    if ((gone?.affected ?? 0) === 0)
                    {
                        return false;
                    }
                }

                if (log !== null)
                {
                    await log(pinned, messageId);
                }
                return true;
            });
        },

        /** The group a room belongs to, or nothing for a room that is no group's. */
        async groupOf(conversationId: string)
        {
            const room = UUID.test(conversationId)
                ? await db.getRepository(Conversation).findOne({ select: { groupId: true }, where: { id: conversationId, kind: 'group' } })
                : null;
            return room?.groupId ?? null;
        },

        /** A server-authored line: `{ key, params }`, never prose. */
        async post(conversationId: string, kind: 'system' | 'invite' | 'result', payload: Record<string, unknown>, senderId: string | null): Promise<MessageRow>
        {
            const inserted = await db.query(
                `insert into messages (conversation_id, sender_id, kind, payload)
                 values ($1, $2, $3, $4)
                 returning id, conversation_id, kind, body, payload, created_at,
                           epoch, seq, iv, sender_device_id, signature, client_at, commitment,
                           frank, expires_at, target_id, voice_id, file_id, file_as, album_id`,
                [conversationId, senderId, kind, JSON.stringify(payload)]
            );
            const message = rowsOf<Omit<MessageRow, 'sender' | 'sender_account_id'>>(inserted)[0];

            if (senderId === null)
            {
                return { ...message, sender: null, sender_account_id: null };
            }
            return {
                ...message,
                sender: await handleOf(senderId),
                sender_account_id: senderId
            };
        },

        /** Moves MY watermark forward, never back. */
        /**
         * One message, for a report to be checked against.
         *
         * Deliberately NOT membership-guarded on the reporter's behalf by this function - the caller
         * checks that, because the question here is "what did this server store", and the answer is
         * needed by moderation as well as by the person filing.
         */
        async frankedMessage(conversationId: string, messageId: string): Promise<MessageRow | null>
        {
            const rows = await db.query(
                `select x.id, x.conversation_id, x.kind, x.body, x.payload, x.created_at,
                        su.handle as sender, x.sender_id as sender_account_id,
                        x.epoch, x.seq, x.iv, x.sender_device_id, x.signature, x.client_at,
                        x.commitment, x.frank, x.expires_at, x.target_id, x.voice_id, x.file_id, x.file_as, x.album_id
                 from messages x
                 left join users su on su.id = x.sender_id
                 where x.conversation_id = $1 and x.id = $2 and x.kind in ('text', 'voice', 'file', 'edit')
                   and (x.expires_at is null or x.expires_at > now())`,
                [conversationId, messageId]
            );

            return firstRow<MessageRow>(rows);
        },

        /**
         * How long a message in this room lasts, and who changed it.
         *
         * Anybody in the conversation may set it, because it is a property of the room and not of
         * whoever opened it. It applies to what is said NEXT: messages already sent were sealed with
         * their own expiry signed into them, and nothing here can reach back and shorten or extend
         * one. Turning it on does not delete history, and the copy says so.
         */
        async setExpiry(me: string, conversationId: string, seconds: number | null)
        {
            await mustBeMember(me, conversationId);

            if (seconds !== null && (!Number.isSafeInteger(seconds) || seconds < 60))
            {
                throw new BadRequestError('That is not a length of time a message can last.');
            }

            await db.getRepository(Conversation).update({ id: conversationId }, { expireAfter: seconds });
            return seconds;
        },

        /**
         * Deletes what has run out.
         *
         * Time-based rather than read-based: a message that expires only once somebody has seen it
         * is a message that lives forever in a thread nobody opens, which is exactly the archive
         * this feature exists to empty.
         */
        async sweepExpired(): Promise<number>
        {
            return db.transaction(async (tx) =>
            {
                const gone = rowsOf<{ voice_id: string | null; file_id: string | null }>(await tx.query('delete from messages where expires_at is not null and expires_at <= now() returning voice_id, file_id'));

                await letGo(
                    tx,
                    [...new Set(gone.flatMap((row) => (row.voice_id === null ? [] : [row.voice_id])))],
                    [...new Set(gone.flatMap((row) => (row.file_id === null ? [] : [row.file_id])))]
                );
                return gone.length;
            });
        },

        /**
         * Lets go of every file no message names that is older than the hold: an upload its sender
         * never sent, and anything a room took with it when the room went.
         */
        async sweepVoice()
        {
            const gone = await db.getRepository(VoiceNote)
                .createQueryBuilder()
                .delete()
                .where('created_at < now() - make_interval(mins => :hold)', { hold: VOICE_HOLD_MINUTES })
                .andWhere('not exists (select 1 from messages m where m.voice_id = voice_notes.id)')
                .andWhere('not exists (select 1 from reports r where r.voice_id = voice_notes.id)')
                .execute();

            return gone.affected ?? 0;
        },

        /** The same for photos, videos and files: whatever no message or report names an hour on. */
        async sweepFiles()
        {
            const gone = await db.getRepository(ChatFile)
                .createQueryBuilder()
                .delete()
                .where('created_at < now() - make_interval(mins => :hold)', { hold: FILE_HOLD_MINUTES })
                .andWhere(`not ${ fileNamed('chat_files') }`)
                .execute();

            return gone.affected ?? 0;
        },

        /**
         * Keeps a photo, a video or a file as its sender's browser sealed it, under the id that
         * browser chose: a voice file's rules, with a file's bounds. The server cannot tell which of
         * the three it is; the browser holds a photo's smaller bound.
         */
        async storeFile(me: string, id: string, bytes: Uint8Array): Promise<{ id: string; size: number; fresh: boolean }>
        {
            if (!UUID.test(id))
            {
                throw fileRefused('file-missing', 'That is not a file id.');
            }

            if (bytes.byteLength < FILE_SEALED_LEAST || bytes.byteLength > FILE_SEALED_MOST)
            {
                throw fileRefused('file-size', 'That file is too large to keep.');
            }

            try
            {
                return await db.transaction(async (tx) =>
                {
                    // One uploader's files are taken one at a time, so the budget cannot be raced past.
                    await tx.query(`select pg_advisory_xact_lock(hashtext('file:uploader'), hashtext($1))`, [me]);

                    const kept = tx.getRepository(ChatFile);
                    const held = await kept.findOne({ select: { id: true, uploaderId: true, size: true }, where: { id } });

                    if (held !== null)
                    {
                        if (held.uploaderId !== me)
                        {
                            throw fileRefused('file-taken', 'That file id is somebody else\'s.');
                        }

                        return { id, size: held.size, fresh: false };
                    }

                    const spent = await kept
                        .createQueryBuilder('v')
                        .select('coalesce(sum(v.size), 0)::bigint', 'bytes')
                        .where('v.uploader_id = :me', { me })
                        .andWhere(`v.created_at > now() - interval '1 day'`)
                        .getRawOne<{ bytes: string }>();

                    if (Number(spent?.bytes ?? 0) + bytes.byteLength > files.dayBytes)
                    {
                        throw fileRefused('file-budget', 'You have sent as much as one day allows.');
                    }

                    const waiting = await kept
                        .createQueryBuilder('v')
                        .where('v.uploader_id = :me', { me })
                        .andWhere(`not ${ fileNamed('v') }`)
                        .getCount();

                    if (waiting >= files.pending)
                    {
                        throw fileRefused('file-pending', 'Send or let go of the files already waiting first.');
                    }

                    await kept.insert({ id, uploaderId: me, bytes: Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength), size: bytes.byteLength });

                    return { id, size: bytes.byteLength, fresh: true };
                });
            }
            catch (error)
            {
                // Two uploaders racing one id: the other's lock is another lock, and the key arbitrates.
                if ((error as { code?: string; driverError?: { code?: string } }).driverError?.code === '23505' || (error as { code?: string }).code === '23505')
                {
                    throw fileRefused('file-taken', 'That file id is somebody else\'s.');
                }
                throw error;
            }
        },

        /** A file's ciphertext, to whoever may fetch it, and nothing to anybody else. */
        async file(me: string, id: string): Promise<Buffer | null>
        {
            if (!UUID.test(id))
            {
                return null;
            }

            const found = await db.getRepository(ChatFile)
                .createQueryBuilder('v')
                .select('v.bytes', 'bytes')
                .where('v.id = :id', { id })
                .andWhere(FILE_REACHED_BY_ME, { me })
                .getRawOne<{ bytes: Buffer }>();

            return found?.bytes ?? null;
        },

        /**
         * Keeps a voice file as its sender's browser sealed it, under the id that browser chose.
         *
         * The same id from the same uploader again is the same file, a retry, answered as already kept;
         * an id somebody else holds is theirs. One account's uploads go one after another, so neither the
         * day's budget nor the cap on files waiting to be sent can be raced past.
         */
        async storeVoice(me: string, id: string, bytes: Uint8Array): Promise<{ id: string; size: number; fresh: boolean }>
        {
            if (!UUID.test(id))
            {
                throw refused('voice-missing', 'That is not a voice file id.');
            }

            if (bytes.byteLength < VOICE_FILE_LEAST || bytes.byteLength > VOICE_FILE_MOST)
            {
                throw refused('voice-size', 'That recording is too short or too large to keep.');
            }

            try
            {
                return await db.transaction(async (tx) =>
                {
                    // Raw, because no repository can say it: one uploader's files are taken one at a time.
                    await tx.query(`select pg_advisory_xact_lock(hashtext('voice:uploader'), hashtext($1))`, [me]);

                    const files = tx.getRepository(VoiceNote);
                    const held = await files.findOne({ select: { id: true, uploaderId: true, size: true }, where: { id } });

                    if (held !== null)
                    {
                        if (held.uploaderId !== me)
                        {
                            throw refused('voice-taken', 'That voice file id is somebody else\'s.');
                        }

                        return { id, size: held.size, fresh: false };
                    }

                    const spent = await files
                        .createQueryBuilder('v')
                        .select('coalesce(sum(v.size), 0)::bigint', 'bytes')
                        .where('v.uploader_id = :me', { me })
                        .andWhere(`v.created_at > now() - interval '1 day'`)
                        .getRawOne<{ bytes: string }>();

                    if (Number(spent?.bytes ?? 0) + bytes.byteLength > voice.dayBytes)
                    {
                        throw refused('voice-budget', 'You have sent as much voice as one day allows.');
                    }

                    const waiting = await files
                        .createQueryBuilder('v')
                        .where('v.uploader_id = :me', { me })
                        .andWhere('not exists (select 1 from messages m where m.voice_id = v.id)')
                        .andWhere('not exists (select 1 from reports r where r.voice_id = v.id)')
                        .getCount();

                    if (waiting >= voice.pending)
                    {
                        throw refused('voice-pending', 'Send or let go of the voice messages already waiting first.');
                    }

                    await files.insert({ id, uploaderId: me, bytes: Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength), size: bytes.byteLength });

                    return { id, size: bytes.byteLength, fresh: true };
                });
            }
            catch (error)
            {
                // Two uploaders racing one id: the other's lock is another lock, and the key arbitrates.
                if ((error as { code?: string; driverError?: { code?: string } }).driverError?.code === '23505' || (error as { code?: string }).code === '23505')
                {
                    throw refused('voice-taken', 'That voice file id is somebody else\'s.');
                }
                throw error;
            }
        },

        /** A voice file's ciphertext, to whoever may hear it, and nothing to anybody else. */
        async voiceFile(me: string, id: string): Promise<Buffer | null>
        {
            if (!UUID.test(id))
            {
                return null;
            }

            const found = await db.getRepository(VoiceNote)
                .createQueryBuilder('v')
                .select('v.bytes', 'bytes')
                .where('v.id = :id', { id })
                .andWhere(HEARD_BY_ME, { me })
                .getRawOne<{ bytes: Buffer }>();

            return found?.bytes ?? null;
        },

        /**
         * The reader has started a voice message. Their own are never marked, as their own lines are
         * never unread. Answers who sent it and whether nobody but its sender had played it before,
         * which is when the sender's dot goes.
         */
        async played(me: string, conversationId: string, messageId: string): Promise<{ sender: string | null; first: boolean }>
        {
            await mustBeMember(me, conversationId);

            const target = UUID.test(messageId)
                ? await db.getRepository(Message)
                    .createQueryBuilder('x')
                    .select('x.sender_id', 'sender')
                    .where('x.id = :messageId', { messageId })
                    .andWhere('x.conversation_id = :conversationId', { conversationId })
                    .andWhere(`x.kind = 'voice'`)
                    .andWhere('(x.expires_at is null or x.expires_at > now())')
                    .getRawOne<{ sender: string | null }>()
                : undefined;

            if (target === undefined)
            {
                throw new NotFoundError('No such voice message here.');
            }

            if (target.sender === me)
            {
                return { sender: me, first: false };
            }

            const plays = db.getRepository(VoicePlay);
            const first = !await plays.existsBy({ messageId });

            await plays.createQueryBuilder().insert().values({ messageId, userId: me }).orIgnore().execute();

            return { sender: target.sender, first };
        },

        /**
         * Moves my watermark to now, and answers whose lines it has just passed and the watermark
         * itself, in whole microseconds (`at`), so whatever was told about lines up to it can be
         * read with them and nothing told after.
         *
         * Those whose lines it passed are the people whose ticks change, so they are the ones to
         * ring. A line of theirs stored after my old watermark is one I had not read; one stored
         * before it they already saw as read.
         */
        async markRead(me: string, conversationId: string)
        {
            const held = await mustBeMember(me, conversationId);

            const moved = firstRow<{ at: string }>(await db.query(
                `update conversation_members set last_read_at = now() where conversation_id = $1 and user_id = $2
                 returning ${ keyOf('last_read_at') } as at`,
                [conversationId, me]
            ));

            const senders = await db.getRepository(Message)
                .createQueryBuilder('x')
                .select('x.sender_id', 'sender')
                .distinct(true)
                .where('x.conversation_id = :conversationId', { conversationId })
                .andWhere(`x.kind in ('text', 'voice', 'file')`)
                .andWhere('x.sender_id is not null')
                .andWhere('x.sender_id <> :me', { me })
                .andWhere('x.created_at > :before', { before: held.last_read_at })
                .getRawMany<{ sender: string }>();

            return { passed: senders.map((row) => row.sender), at: moved!.at };
        },

        async setPinned(me: string, conversationId: string, pinned: boolean)
        {
            await mustBeMember(me, conversationId);
            await db.getRepository(ConversationMember).update({ conversationId, userId: me }, { pinned });
        },

        /**
         * The direct conversation with somebody, created if it does not exist.
         *
         * The INSERT carries the pair key and `on conflict do nothing`, so two people opening a
         * chat with each other simultaneously cannot end up with two threads. The loser reads the
         * winner's row - which is the row it wanted.
         */
        async openDirect(me: string, otherId: string): Promise<string>
        {
            const refusal = await social.mayMessage(me, otherId);
            if (refusal !== null)
            {
                throw messageRefused(refusal);
            }

            const key = pairKeyOf(me, otherId);

            return db.transaction(async (tx) =>
            {
                const inserted = await tx.query(
                    `insert into conversations (kind, pair_key)
                     values ('direct', $1)
                     on conflict (pair_key) where kind = 'direct' do nothing
                     returning id`,
                    [key]
                );

                const created = firstRow<{ id: string }>(inserted);
                if (created === null)
                {
                    const existing = await tx.getRepository(Conversation).findOneOrFail({
                        select: { id: true },
                        where: { kind: 'direct', pairKey: key }
                    });
                    return existing.id;
                }

                await tx.query(
                    `insert into conversation_members (conversation_id, user_id)
                     values ($1, $2), ($1, $3)
                     on conflict do nothing`,
                    [created.id, me, otherId]
                );
                return created.id;
            });
        }
    };
}
