import { enumOf, object, array, number, literal, boolean } from '@azerothjs/schema';
import { CALL_ENDINGS } from '../calls/calls.contract.ts';
import { string } from '../../core/lib/wire.ts';
import { FILE_ALBUM_MOST, FILE_ALBUM_LEAST, FILE_AS } from './chat.files.ts';
import { MEDIA_KINDS } from './chat.pages.ts';

export const messageKind = enumOf(['text', 'voice', 'file', 'reaction', 'edit', 'deleted', 'system', 'invite', 'result']);

/**
 * What a server-authored line may say ABOUT, as a closed set.
 *
 * Not a free-form bag: the server writes these, the client renders them through the message
 * catalogue, and an open shape is how a "system message" ends up carrying prose that looks like
 * somebody said it. Every parameter here is an id or a handle the client resolves itself.
 */
export const lineParams = object({
    game: string().optional(),
    winners: array(string(), { max: 9 }).optional(),
    who: string().optional(),
    tableId: string().optional(),

    /** A group's name, for the line that says it changed. Free text, rendered as a value. */
    name: string().optional(),

    /** Whom a donation went to: a handle. */
    to: string().optional(),

    /** Wei: what a donation gave. */
    amount: string({ pattern: /^[0-9]{1,40}$/ }).optional(),

    /** How a call ended, for the line its room is told; `who` is whoever rang. */
    ending: enumOf(CALL_ENDINGS).optional(),

    /** How long a call that was answered lasted, in whole seconds. */
    seconds: string({ pattern: /^[0-9]{1,9}$/ }).optional()
});

export const line = object({ key: string(), params: lineParams });

/**
 * A sealed row about another row: a reaction, or an edit of the words of a line. Its target is in
 * the clear, so that a page of history can be handed what is about its lines; what it says is not.
 */
export const chatRelation = object({
    id: string(),
    conversationId: string(),
    kind: messageKind,
    target: string(),
    from: string().optional(),
    body: string(),
    at: string(),
    epoch: number(),
    seq: number(),
    iv: string(),
    senderDeviceId: string(),
    senderAccountId: string(),
    signature: string(),
    clientAt: string(),
    commitment: string(),
    expiresAt: string().optional()
});

/**
 * One message.
 *
 * `body` XOR `payload`, the same exclusive-or the database holds: words for what a person typed,
 * `{ key, params }` for the three kinds the server authors. `from` is a HANDLE, because that is
 * what the client keys people by and what survives being shown to somebody who has never seen
 * this account before.
 */
export const chatMessage = object({
    id: string(),
    conversationId: string(),
    kind: messageKind,
    from: string().optional(),
    body: string().optional(),
    payload: line.optional(),
    at: string(),

    /**
     * The envelope, present on a sealed message and absent from a line the server wrote.
     *
     * These are the AAD fields that are not already somewhere else in this shape. `body` is the
     * ciphertext for a text message, so every one of them has to travel or the recipient cannot
     * reconstruct what the signature was made over. `senderAccountId` travels rather than being
     * looked up from the member list, because somebody who has LEFT a conversation is not in that
     * list and their messages are still in it.
     */
    epoch: number().optional(),
    seq: number().optional(),
    iv: string().optional(),
    senderDeviceId: string().optional(),
    senderAccountId: string().optional(),
    signature: string().optional(),
    clientAt: string().optional(),

    /**
     * The franking commitment, in the clear.
     *
     * The server's own MAC over it deliberately does NOT travel: a client has no way to check it and
     * no reason to hold it, and publishing it would hand every reader a token that only matters when
     * a report is filed.
     */
    commitment: string().optional(),

    /** When it stops existing, if it does. Absent on a message that lasts. */
    expiresAt: string().optional(),
    reactions: array(chatRelation).optional(),

    /** The newest edit of the line by whoever wrote it. Every reader opens it and checks that again. */
    edits: array(chatRelation, { max: 1 }).optional(),

    /**
     * The file a voice message plays, in the clear as a reaction's target is. Its sealed document
     * names the file again, and a reader refuses a message whose two disagree.
     */
    voice: string().optional(),

    /**
     * The file a photo, a video or a file message names, in the clear as a voice message's is. Its
     * sealed document names it again, with its key, its name and its size.
     */
    file: string().optional(),

    /** What that file was sent as. The document says it again, and a reader refuses a message whose two disagree. */
    fileAs: enumOf(FILE_AS).optional(),

    /** The album it was sent in, a photo or a video alone. Its document names it again with its place. */
    album: string().optional(),

    /**
     * Where the author stands in the room's group, where that is above a member: what the page asks
     * before offering to take the line away. Absent from a member's line, from the line of somebody
     * who left, and from every room that is not a group's.
     */
    rank: enumOf(['owner', 'admin', 'moderator']).optional(),

    /** A voice message the reader has played. */
    played: literal(true).optional(),

    /** A voice message of the reader's that somebody else has played. */
    heard: literal(true).optional(),

    /**
     * The reader's own line, and somebody else in the room has read up to it: the newest read
     * watermark among the others is at or past the moment it was stored. The server's own fact,
     * as the unread count is, and absent from anybody else's line.
     */
    read: literal(true).optional()
});

export const conversationKind = enumOf(['direct', 'group', 'game']);

/**
 * A conversation as the list needs it: who is in it, what was last said, and how much of it I
 * have not read. `pinned` and `unread` are MINE - they come from my membership row, not from
 * the conversation - so pinning a thread does not pin it for everybody in it.
 */
export const conversationSummary = object({
    id: string(),
    kind: conversationKind,
    members: array(string()),
    game: string().optional(),
    title: string().optional(),
    groupId: string().optional(),
    tableId: string().optional(),
    pinned: boolean(),
    unread: number(),
    last: chatMessage.optional(),

    /** How long a message in this room lasts, in seconds. Absent when it lasts. */
    expireAfter: number().optional(),
    quiet: literal(true).optional()
});

export const conversationList = object({ conversations: array(conversationSummary), cursor: string().optional() });

/**
 * One page of history, oldest-first within the page, plus the cursor for the page BEFORE it.
 *
 * Keyset, not offset: a conversation grows at one end while somebody reads the other, and an
 * offset page repeats or skips a line every time a message arrives.
 */
/** A line pinned at the head of its room: the line as the thread draws it, who pinned it and when. */
export const pinnedLine = object({ message: chatMessage, by: string().optional(), at: string() });

export const messagePage = object({
    messages: array(chatMessage),
    hasMore: boolean(),
    cursor: string().optional(),

    /** The room's pins, newest first, on the first page and on no other. */
    pins: array(pinnedLine).optional()
});

export const pinLineInput = object({ messageId: string({ min: 1, max: 64 }) });

/**
 * What sending a sealed message states.
 *
 * The server checks the shape, the membership, the policy and that the device is this account's -
 * and then stores an envelope it cannot open and a ciphertext it cannot read. It does not check
 * the signature: the only thing a signature check here would prove is that the client that sent it
 * could also make it, which is not in doubt, and the recipient has to do the real check anyway.
 *
 * `id` is chosen by the CLIENT, because the message id is bound into the AAD and a server-assigned
 * id could not be. That is not a hole - the id is a uuid the sender picks, the primary key refuses
 * a collision, and nothing about the id authorises anything.
 */
export const sendInput = object({
    id: string(),
    kind: enumOf(['text', 'voice', 'file', 'reaction', 'edit']),
    target: string().optional(),

    /** The file a voice message names: an upload of the sender's own, or a file a forward reuses. */
    voice: string().optional(),

    /** The file a photo, a video or a file message names, under the same rule. */
    file: string().optional(),

    /** What that file is sent as, which a file message states; in the clear for the gallery, and in the document again. */
    fileAs: enumOf(FILE_AS).optional(),
    epoch: number(),
    seq: number(),
    iv: string(),

    /** Ciphertext. The only field in this product that is deliberately unreadable to the server. */
    body: string(),

    senderDeviceId: string(),
    signature: string(),
    clientAt: string(),

    /** `HMAC(frankingKey, plaintext)`, with the key sealed inside `body`. See *Franking*. */
    commitment: string(),

    /**
     * When this message stops existing, in epoch milliseconds. `0` means it does not.
     *
     * Signed into the envelope, so this server can delete the row on time and cannot extend a
     * message's life by a second - a recipient checks the expiry it was signed with, not the one a
     * row happens to carry.
     */
    expiresAt: number()
});

/** Turning disappearing messages on for a room, or off. Seconds, or absent for off. */
export const expiryInput = object({ seconds: number().optional() });

export const expiryResult = object({ seconds: number().optional() });

/**
 * One epoch as its recipients receive it: the commitment, and this device's copy of the key.
 *
 * `wrapped` is absent rather than null when this device was not a recipient, which is the state a
 * device lands in after somebody else rotated without it - it can read nothing of this epoch and
 * has to wait to be included in the next one. `stale` says the recipient set no longer describes
 * the room, and it is the whole of rotation: the next sender mints, because this server holds no
 * key it could re-wrap with.
 */
export const epochState = object({
    epoch: number().optional(),
    mintedBy: string().optional(),

    /** The sorted recipient device ids, exactly as the minter signed them. */
    recipients: string().optional(),
    signature: string().optional(),
    confirmation: string().optional(),

    wrapped: object({ ephemeralKey: string(), wrapped: string() }).optional(),

    /** The next number this device may use for a message in this epoch. */
    nextSeq: number(),

    /** Who a new epoch could be wrapped to right now, as the server sees eligibility. */
    eligible: array(string()),

    stale: boolean()
});

/**
 * Which epoch to read, when it is not the current one.
 *
 * History is the reason this exists. A page of old messages is sealed under the epoch that was
 * current when it was written, and a device reading it after a rotation needs that epoch's wrapped
 * key - which it can only be given for an epoch it was a recipient of. Absent means "the one in
 * force now", which is what sending needs.
 */
export const epochQuery = object({
    epoch: string().optional(),

    /**
     * Which device is asking.
     *
     * It used to be resolved from `sessions.device_id`, which is only ever written by an enrolment -
     * so a browser that signed out and back in held perfectly good keys, was never offered the
     * enrol button (its keyring is not empty), and could never be handed its own wrapped key again.
     * The caller names its device and the server checks the device is theirs, which is the same
     * authorisation `mint` already does and does not depend on how the session came to exist.
     */
    device: string().optional()
});

export const wrappedKey = object({
    deviceId: string(),
    ephemeralKey: string(),
    wrapped: string()
});

/**
 * Minting the next epoch.
 *
 * The epoch and every wrapped key arrive together and are written in one transaction. An epoch row
 * with missing keys is an epoch somebody cannot open, and it would take the conversation with it:
 * every later sender would seal under a key that recipient does not hold.
 */
export const mintEpochInput = object({
    epoch: number({ int: true, min: 0, max: 2147483647 }),
    mintedBy: string({ max: 22 }),
    recipients: array(string()),
    signature: string(),
    confirmation: string(),
    keys: array(wrappedKey)
});

/**
 * Whether this caller claimed the epoch.
 *
 * `false` is an ordinary outcome, not an error: two devices noticing the same membership change at
 * the same moment both compute the same next number, and the primary key arbitrates. The loser
 * refetches - and if the winner's recipient set is the one it expected, there is nothing left to
 * do. A 409 here would make a race that resolved itself correctly look like a failure.
 */
export const mintResult = object({ minted: boolean(), epoch: number() });

export const pinInput = object({ pinned: boolean() });

export const conversationRef = object({ id: string() });

export const threadQuery = object({ cursor: string().optional(), limit: string({ max: 3 }).optional() });

/**
 * Two to ten photos and videos sent together as one album (MS-D46): each its own sealed message, as
 * one sent alone states it, under the album id their sender chose.
 */
export const albumInput = object({
    album: string({ max: 36 }),
    messages: array(sendInput, { min: FILE_ALBUM_LEAST, max: FILE_ALBUM_MOST })
});

export const albumSent = object({ messages: array(chatMessage) });

/** Which of a conversation's lists the gallery reads, and from where. */
export const mediaQuery = object({
    kind: enumOf(MEDIA_KINDS),
    cursor: string({ max: 80 }).optional()
});

/** A page of a conversation's gallery: the sealed rows, newest first, with the cursor to the next. */
export const mediaPage = object({ messages: array(chatMessage), cursor: string().optional() });
