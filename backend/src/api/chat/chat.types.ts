import type { Infer } from '@azerothjs/schema';
import type { chatRelation, chatMessage, conversationSummary, messagePage, epochState, mediaPage } from './chat.schema.ts';
import type { ConversationDevices, ConversationSigners } from '../devices/devices.contract.ts';

export type ChatRelation = Infer<typeof chatRelation>;

export type ChatMessage = Infer<typeof chatMessage>;

export type ConversationSummary = Infer<typeof conversationSummary>;

export type MessagePage = Infer<typeof messagePage>;

export type EpochState = Infer<typeof epochState>;

export type MediaPage = Infer<typeof mediaPage>;

/** A sealed message as a send states it: an envelope this server reads, and a body it cannot. */
export interface SealedSend
{
    id: string;
    kind: 'text' | 'voice' | 'file' | 'reaction' | 'edit';
    target?: string;
    voice?: string;
    file?: string;
    fileAs?: 'photo' | 'video' | 'file';
    epoch: number;
    seq: number;
    iv: string;
    body: string;
    senderDeviceId: string;
    signature: string;
    clientAt: string;
    commitment: string;
    expiresAt: number;
}

export interface ChatPort
{
    list(me: string, cursor?: string): Promise<{ conversations: ConversationSummary[]; cursor?: string }>;

    /**
     * The member devices of one conversation, as a peer may see them.
     *
     * Here rather than on `DevicePort` because the authorisation is the conversation: being in it
     * is what entitles you to the keys of the people in it, and the membership check that answers
     * every other chat route is the same one that answers this.
     */
    devices(me: string, conversationId: string): Promise<ConversationDevices>;

    /**
     * Every device that could have signed in this conversation, revoked ones included.
     *
     * A separate read from `devices` because it answers a separate question. That one is "who may
     * I wrap a key to", which must exclude a device somebody signed out; this one is "who could
     * have signed what I am reading", which must not - a device revoked in April still signed what
     * it signed in March, and hiding it would make that history permanently unverifiable.
     */
    signers(me: string, conversationId: string): Promise<ConversationSigners>;

    /**
     * Where the key schedule has got to, from a device this account owns.
     *
     * A caller may name a device explicitly; otherwise the session's bound device is used when
     * present. Sessions created by wallet sign-in can be unbound while the browser still holds
     * previously enrolled keys.
     */
    epoch(
        me: string,
        sessionId: string,
        conversationId: string,
        epoch: string | undefined,
        device: string | undefined
    ): Promise<EpochState>;

    /**
     * Claims the next epoch, or reports that somebody else claimed it first.
     *
     * The signing device is authenticated by its signature and ownership, not by a session binding:
     * sessions created by wallet sign-in are intentionally not bound to an existing device.
     */
    mint(me: string, conversationId: string, input: {
        epoch: number;
        mintedBy: string;
        recipients: string[];
        signature: string;
        confirmation: string;
        keys: { deviceId: string; ephemeralKey: string; wrapped: string }[];
    }): Promise<{ minted: boolean; epoch: number }>;

    messages(me: string, conversationId: string, cursor: string | undefined, limit?: string): Promise<MessagePage>;

    /**
     * Stores a sealed message: an envelope this server can read and a body it cannot.
     *
     * The session's device is what the envelope must name. A message claiming to come from another
     * of the account's devices is refused rather than stored - a device signs its own words, and
     * accepting one device's claim about another's is the shape of every re-attribution this
     * format binds the AAD to prevent.
     */
    send(me: string, sessionId: string, conversationId: string, input: SealedSend): Promise<ChatMessage>;

    /** Two to ten photos and videos sent together as one album, each its own sealed message (MS-D46). */
    sendAlbum(me: string, sessionId: string, conversationId: string, input: { album: string; messages: SealedSend[] }): Promise<{ messages: ChatMessage[] }>;

    remove(me: string, conversationId: string, messageId: string): Promise<void>;

    /** Takes away every photo and video of an album at once, as its sender or the group's staff may. */
    removeAlbum(me: string, conversationId: string, album: string): Promise<void>;

    /** A conversation's photos and videos, its files or its voice messages, a page at a time (MS-D25). */
    media(me: string, conversationId: string, kind: 'media' | 'files' | 'voice', cursor: string | undefined): Promise<MediaPage>;

    /** Pins a line for everybody in the room, or takes its pin away; a group says who may. */
    pinLine(me: string, conversationId: string, messageId: string): Promise<void>;
    unpinLine(me: string, conversationId: string, messageId: string): Promise<void>;

    /** Keeps a voice file as its sender's browser sealed it. `fresh` is false for a retry of one already kept. */
    storeVoice(me: string, id: string, bytes: Uint8Array): Promise<{ id: string; size: number; fresh: boolean }>;

    /** A voice file's ciphertext, or null for anybody who may not hear it and for a file that is not there. */
    voiceFile(me: string, id: string): Promise<Uint8Array | null>;

    /** Keeps a photo, a video or a file as its sender's browser sealed it. `fresh` is false for a retry. */
    storeFile(me: string, id: string, bytes: Uint8Array): Promise<{ id: string; size: number; fresh: boolean }>;

    /** A file's ciphertext, or null for anybody who may not fetch it and for a file that is not there. */
    file(me: string, id: string): Promise<Uint8Array | null>;

    /** The reader has started a voice message: its dot goes, and its sender's when nobody had played it. */
    played(me: string, conversationId: string, messageId: string): Promise<void>;

    /**
     * How long a message in this room lasts, in seconds. Null turns it off.
     *
     * A property of the ROOM, settable by anybody in it, applying to what is said NEXT. It cannot
     * reach back: every message already sent carries its own expiry, signed.
     */
    setExpiry(me: string, conversationId: string, seconds: number | null): Promise<number | null>;
    markRead(me: string, conversationId: string): Promise<void>;
    setPinned(me: string, conversationId: string, pinned: boolean): Promise<void>;

    /** The direct conversation with a handle, created if this is the first word between them. */
    openDirect(me: string, handle: string): Promise<string>;
}
