import type { AlbumMark } from '../../../../../backend/src/contract.ts';
import type { GameId } from '../../../shared/data/games.ts';

/**
 * The chat shapes the browser renders.
 *
 * These are the client's view of what the server sends - `chat.source.ts` maps a
 * `ConversationSummary` and a `ChatMessage` onto them. They were declared in `data/mock/types.ts`
 * alongside twenty-four invented people, which made them look like fixture types; they are not,
 * and the mock they lived in is gone.
 *
 * `text` is a plain string because a message is what somebody typed. It carried a bilingual pair
 * while the fixtures wrote both halves of every line, which is a shape the wire format does not
 * have and could not have: words are words.
 */

export type ConversationKind = 'direct' | 'group' | 'game';

export interface Conversation
{
    id: string;

    /** How long a message in this room lasts, in seconds. Null is off. */
    expireAfter: number | null;
    kind: ConversationKind;
    participants: string[];
    groupId: string | null;
    tableId: string | null;
    game: GameId | null;
    title: string | null;
    pinned: boolean;
    lastReadAt: number;
    quiet: boolean;
}

export type MessageKind = 'text' | 'voice' | 'file' | 'deleted' | 'system' | 'invite' | 'result';

/**
 * A photo, a video or a file as its sealed document says it, once this browser has opened it: the
 * file, the key that opens it, what it is sent as, its name, its type, its size and, for a picture or
 * a film, its proportions, its length and a thumb. The words under it are the message's `text`.
 */
export interface Attachment
{
    id: string;
    key: string;
    iv: string;
    as: 'photo' | 'video' | 'file';
    mime: string;
    name: string;
    bytes: number;
    w?: number;
    h?: number;
    ms?: number;
    thumb?: string;
}

/** What the composer hands over to be sent: the file in the clear, and what was found about it. */
export interface FileDraft
{
    plain: Uint8Array;
    as: Attachment['as'];
    mime: string;
    name: string;
    w?: number;
    h?: number;
    ms?: number;
    thumb?: string;
}

/**
 * A voice message as its sealed document says it, once this browser has opened it: the file, the key
 * that opens it, what its recorder made, how long its recorder measured it and its loudness in levels.
 */
export interface VoiceNote
{
    id: string;
    key: string;
    iv: string;
    mime: string;
    ms: number;
    wave: number[];
    bytes: number;
}

/** What a recorder hands over to be sent: the recording in the clear, its type, its length and its levels. */
export interface VoiceRecording
{
    plain: Uint8Array;
    mime: string;
    ms: number;
    wave: number[];
}

export interface Reaction
{
    id: string;
    from: string;
    emoji: string;
}

/**
 * What a server-authored line says ABOUT, as a closed set.
 *
 * The same shape `lineParams` declares on the wire: every value is an id the client resolves, never
 * a sentence. An open bag here is how a "system message" ends up carrying prose.
 */
export interface MessageRef
{
    tableId?: string;
    game?: GameId;
    conversationId?: string;
    winners?: readonly string[];
}

/**
 * A sentence the SERVER wrote, as a catalogue key and its parameters.
 *
 * Composed at display time, so switching language re-renders it in place. A message somebody typed
 * does not change - which is why `text` and `line` are different fields and a row is one or the
 * other, never both.
 */
export interface MessageLine
{
    key: string;
    params: Record<string, string | readonly string[]>;
}

/**
 * Why a message on the screen is not words.
 *
 * Under `nura-e2ee/v1` the server cannot read a text message, so `text` is whatever THIS browser
 * managed to open - and every way that can fail is a different sentence rather than a blank
 * bubble. `bad-signature` and `tampered` are alarms: they mean the row was edited. The other
 * three are ordinary states a person can act on, or wait out.
 */
export type MessageLock =
    | 'unknown-sender'
    | 'bad-signature'
    | 'no-key'
    | 'tampered'
    | 'no-epoch-key'

    /** It ran out. The row is on its way to being deleted and is not shown in the meantime. */
    | 'expired';

export interface Message
{
    id: string;
    conversationId: string;
    from: string;
    kind: MessageKind;

    /** What was said, once this browser has opened it. Empty while `locked` says why it has not. */
    text: string;

    /** Absent when the message is readable, which is the ordinary case. */
    locked?: MessageLock;

    /**
     * The franking key this message was committed under, held in memory and nowhere else.
     *
     * Whoever can read a message can report it, and this is what makes the report checkable: the
     * server recomputes the sender's commitment from these words and this key. It is deliberately
     * never persisted - `chat.archive()` holds it only for as long as the thread is open, and a
     * message this browser could not open does not have one at all.
     */
    frankingKey?: string;

    plain?: string;
    reply?: string;
    forwarded?: boolean;
    reactions?: Reaction[];

    /**
     * Whoever wrote the line has changed its words, and `text` is what it says now. The edit is a
     * sealed row of its own, so a report of the line as it reads discloses the edit: its id, the
     * document it sealed and the key that commits to it. `at` is when its writer says they made it.
     */
    edited?: { id: string; at: number; plain: string; frankingKey: string };

    line?: MessageLine;
    at: number;

    /**
     * When this stops existing, in epoch milliseconds. Absent on a message that lasts.
     *
     * Carried on the client's copy so the in-memory archive can evict it when its moment passes. A
     * message that runs out while it is sitting there is never read again - the server stops
     * returning it - so nothing would come back to remove it, and it would stay findable by its
     * words for as long as the tab was open.
     */
    expiresAt?: number;

    /** The reader's own line, and somebody else in the room has read up to it. */
    read?: boolean;

    /** A voice message's file and what its sender sealed about it. */
    voice?: VoiceNote;

    /** A photo, a video or a file, and what its sender sealed about it. Its caption is `text`. */
    file?: Attachment;

    /** Where a photo or a video stands in the album it was sent in, when its row and its document agree on which album. */
    album?: AlbumMark;

    /** A voice message the reader has played. */
    played?: boolean;

    /** A voice message of the reader's that somebody else has played. */
    heard?: boolean;

    /** Where its author stands in the room's group, where that is above a member: the server's word, as it reads now. */
    rank?: 'owner' | 'admin' | 'moderator';

    /**
     * A line of the reader's that this browser is still sending, has sent and not yet read back, or
     * could not send. Absent on every line the server handed over.
     */
    outgoing?: 'sending' | 'sent' | 'failed';

    ref: MessageRef | null;
}

export interface FriendRequest
{
    id: string;
    from: string;
    to: string;
    at: number;
}

export type ReportCategory = 'harassment' | 'spam' | 'cheating' | 'inappropriate' | 'other';

export type ReportStatus = 'received' | 'reviewed' | 'actioned';

export interface Report
{
    id: string;
    against: string;
    category: ReportCategory;
    at: number;
    status: ReportStatus;
}
