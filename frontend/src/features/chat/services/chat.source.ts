import { ApiError, client } from '../../../shared/api/api.ts';
import type { ChatMessage } from '../../../shared/api/api.ts';
import type { Attachment, Conversation, Message, MessageKind, Reaction, VoiceNote } from '../data/chat.ts';
import { decodeEdit, decodeFile, decodeReaction, decodeText, decodeVoice, encodeEdit, encodeFile, encodeReaction, encodeText, encodeVoice } from '../lib/body.ts';
import { forgetFile } from '../lib/file-held.ts';
import { forgetAudio } from '../../calls/lib/voice-held.ts';
import { decodeWave, encodeWave } from '../lib/voice-note.ts';
import { chatFiles } from './chat-files.ts';
import { voiceFiles } from '../../calls/services/voice-files.ts';
import { forget } from '../../../shared/crypto/crypto.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { keyStore } from '../../../shared/crypto/device-keys.ts';
import {
    currentEpoch,
    heldKey,
    historicalKey,
    openMessage,
    sealForSend,
    type EpochFailure,
    type MessageFailure,
    type OpenedMessage
} from '../../../shared/crypto/sealing.ts';
import type { MemberSeal } from '../../../shared/crypto/seal-state.ts';
import type { AlbumMark, FileAs } from '../../../../../backend/src/contract.ts';
import { THREAD_MOST, THREAD_PAGE, type MediaKind } from '../../../../../backend/src/contract.ts';

export interface ChatScope
{
    me: string;
    blocked: readonly string[];
}

/**
 * Why a send could not be sealed, carried as data rather than flattened into a sentence.
 *
 * `post` used to throw a string with the failure interpolated into it, and the only toast a page
 * could show was the one generic line - which told somebody whose room holds a member with no
 * confirmed browser that the problem was somebody else's. The failure and the member it names are
 * both things the screen can speak precisely, so the error carries them and the page decides what
 * to say.
 */
export class SealFailure extends Error
{
    public readonly failure: EpochFailure | 'no-keys';

    public readonly blocked: MemberSeal | null;

    constructor(failure: EpochFailure | 'no-keys', blocked: MemberSeal | null)
    {
        super(`seal: ${ failure }`);
        this.failure = failure;
        this.blocked = blocked;
    }
}

export interface ConversationRow
{
    conversation: Conversation;
    last: Message | null;
    unread: number;
}

/**
 * Where a conversation comes from.
 *
 * One interface, and the store talks to nothing else. `createApiSource` is the only
 * implementation the product ships; a test substitutes its own through `setChatSource` to drive
 * the states - loading, refused, offline - that a working server does not produce on demand.
 *
 * The `scope` argument is what the caller KNOWS rather than what the source needs: the session
 * cookie already says who is asking, so the API implementation ignores it. It is still passed,
 * because a source that had to guess who it was serving would be a source that could serve the
 * wrong person.
 */
export interface ThreadPage
{
    messages: Message[];
    earlier: boolean;

    /** The room's pinned lines, newest first, as its first page names them. */
    pins: Message[];
}

export interface ConversationPage
{
    rows: ConversationRow[];
    more: boolean;
}

/**
 * A voice message's file on its way up. `body` is null when the file is up already (a send again
 * after the upload went, a forward of a file the reader heard); `uploaded` is told the moment it is.
 */
export interface VoiceUpload
{
    body: Uint8Array | null;
    progress: (fraction: number) => void;
    uploaded: () => void;
}

/** A photo, a video or a file on its way up, as a voice message's is. */
export type FileUpload = VoiceUpload;

export interface ChatSource
{
    conversations(scope: ChatScope, signal: AbortSignal, pages?: number): Promise<ConversationPage>;
    thread(id: string, scope: ChatScope, signal: AbortSignal, wanted?: number): Promise<ThreadPage>;

    /** A page of a conversation's gallery, newest first (MS-D25), opened here as the thread's lines are, and where the next page starts. */
    media(id: string, scope: ChatScope, kind: MediaKind, cursor?: string): Promise<{ messages: Message[]; cursor?: string }>;
    /**
     * Seals and sends. `expiresAt` is epoch milliseconds, or 0 for a message that lasts.
     *
     * The caller supplies it rather than this reading the room's setting, because the setting lives
     * in the chat store and a source that fetched it would be a second place for the two to
     * disagree about how long a message should last.
     */
    post(message: Message, expiresAt?: number): Promise<void>;

    /** Puts a voice message's file up unless it is up already, then seals and sends the message naming it. */
    postVoice(message: Message, expiresAt: number, file: VoiceUpload): Promise<void>;

    /** Puts a photo, a video or a file up unless it is up already, then seals and sends the message naming it. */
    postFile(message: Message, expiresAt: number, file: FileUpload): Promise<void>;

    /**
     * Puts up every photo and video of an album that is not up yet, then seals each, in its place, and
     * sends them together in one request (MS-D46). `files` is each message's file, in the same order.
     */
    postAlbum(messages: readonly Message[], expiresAt: number, files: readonly FileUpload[]): Promise<void>;

    /** The reader has started a voice message. */
    played(conversationId: string, messageId: string): Promise<void>;
    react(conversationId: string, from: string, target: string, emoji: string, at: number, expiresAt: number): Promise<void>;

    /** Seals new words for a line of the reader's, to last exactly as long as the line does. */
    edit(conversationId: string, from: string, target: string, text: string, at: number, expiresAt: number): Promise<void>;
    remove(conversationId: string, messageId: string): Promise<void>;

    /** Takes every photo and video of an album away at once. */
    removeAlbum(conversationId: string, album: string): Promise<void>;

    /** Pins a line at the head of its room, or lets it go from there. */
    pinLine(conversationId: string, messageId: string): Promise<void>;
    unpinLine(conversationId: string, messageId: string): Promise<void>;
    openDirect(scope: ChatScope, personId: string, at: number): Promise<string>;
    archive(scope: ChatScope): Message[];
    reset(): void;
}

const byAt = (a: Message, b: Message) => a.at - b.at;

const sealedAs = (wire: ChatMessage) => [
    wire.conversationId,
    wire.epoch,
    wire.seq,
    wire.id,
    wire.senderAccountId,
    wire.senderDeviceId,
    wire.kind,
    wire.clientAt,
    wire.commitment,
    wire.expiresAt,
    wire.iv,
    wire.body,
    wire.signature
].join('|');

/**
 * Every live source, so the plaintext they hold can be thrown away from outside them.
 *
 * `session.store.ts` cannot reach `chat.store.ts` - session, chat and account form a cycle - and
 * the archive is the one thing in this file that MUST be droppable at sign-out. Registering here
 * keeps that one line, in the same place the keys are surrendered, rather than at each of the two
 * sign-out buttons where the next one added would forget.
 */
const live = new Set<{ reset(): void }>();

/**
 * Throws away every decrypted message this browser is holding.
 *
 * Surrendering the KEYS is not enough and that gap was a real one: a browser keeps what it has
 * already opened in memory, sign-out is a client-side navigation with no reload, and signing in as
 * somebody else does not replace the module that holds it. The next person at the keyboard - a
 * shared machine, a borrowed laptop, a device being handed back - signed in as themselves, opened
 * search, and read the previous person's messages without needing a key at all, because the
 * plaintext outlived the keys that produced it.
 */
export function forgetArchive()
{
    for (const source of live)
    {
        source.reset();
    }

    forgetAudio();
    forgetFile();
}

/**
 * The SERVER's chat, behind the same interface the local one implements.
 *
 * Two translations happen here and nowhere else. A server message is `body` XOR
 * `{ key, params }`; the client's `Message` still carries the mock's `text` field, so a payload
 * arrives as `line` and the bubble renders it through the catalogue. And a conversation's
 * members are HANDLES, which is what the client keys people by since the people themselves became
 * the server's.
 *
 * `archive` is what this DEVICE has fetched. Under `nura-e2ee/v1` there is no server-side
 * message index to ask, so search is over the history this browser has actually seen - and saying
 * so is the honest version of a feature that cannot be what it was.
 *
 * **This is where the sealing happens, and it is the only place.** A message goes out as ciphertext
 * and an envelope, and comes back as a row this browser has to open for itself. The store above
 * never sees either half: it asks for messages and gets words, exactly as it did when the server
 * could read them, and a message this device cannot open arrives with `locked` saying why rather
 * than as an empty bubble or an exception.
 *
 * The LIST and the THREAD open messages differently, on purpose. A thread will fetch an old epoch's
 * key when it needs one, because opening a thread is one navigation and the reader is waiting for
 * exactly this. The list will not: thirty rows each fetching an epoch is thirty requests on every
 * navigation, which is the shape that took the rate limiter out during the responsive matrix. So a
 * preview opens only if this browser already holds the key, and says `locked` until the thread has
 * been opened once.
 */
export const ARCHIVE_MAX = 5000;

export function createApiSource()
{
    const archive = new Map<string, Message>();

    /** Whose messages are in this Map. Set the first time anything is read for somebody. */
    let openedFor = '';

    let age = 0;

    const remember = (born: number, message: Message) =>
    {
        if (born !== age)
        {
            return message;
        }

        // A message that has run out leaves the archive rather than being replaced in it. The
        // archive is what `search.store.ts` reads, so a disappearing message that stayed here would
        // go on being findable by its words long after it stopped being readable in the thread -
        // which is the opposite of what the room agreed to.
        if (message.locked === 'expired' || message.kind === 'deleted')
        {
            archive.delete(message.id);
            return message;
        }

        archive.delete(message.id);
        archive.set(message.id, message);

        for (const id of archive.keys())
        {
            if (archive.size <= ARCHIVE_MAX)
            {
                break;
            }
            archive.delete(id);
        }

        return message;
    };

    /**
     * One message, as the client holds it.
     *
     * Two of these fields are deliberately NOT the ones the server sent.
     *
     * `from` is the handle of the device that actually signed, resolved through the signers list
     * from the account uuid in the AAD - not `wire.from`, which is an unsigned column the server
     * chooses and which would otherwise make the author on the screen the server's to pick.
     *
     * `at` is the sender's own `clientAt`, which is bound into the AAD, rather than `created_at`,
     * which the server writes and can rewrite. The envelope's stated guarantee - "binding clientAt
     * stops it re-dating one" - is only true if the read path actually looks at it.
     *
     * A server-authored line has neither, and keeps the server's timestamp: it has no envelope and
     * no author to resolve, which is the whole point of the kind split.
     */
    const asMessage = (
        born: number,
        wire: ChatMessage,
        text: string,
        locked: MessageFailure | null,
        signed?: { from: string; frankingKey: string; plain: string; reply?: string; fwd?: true; reactions: Reaction[]; edited?: Message['edited']; voice?: VoiceNote; file?: Attachment; album?: AlbumMark }
    ) =>
    {
        const said = wire.payload?.params ?? {};
        const params = Object.fromEntries(
            Object.entries(said).filter((entry): entry is [string, string | string[]] => entry[1] !== undefined)
        );

        return remember(born, {
            id: wire.id,
            conversationId: wire.conversationId,
            from: signed?.from ?? wire.from ?? '',
            kind: wire.kind as MessageKind,
            text,
            ...(locked === null ? {} : { locked }),
            ...(signed === undefined ? {} : { frankingKey: signed.frankingKey, plain: signed.plain }),
            ...(signed?.reply === undefined ? {} : { reply: signed.reply }),
            ...(signed?.fwd === true ? { forwarded: true } : {}),
            ...(signed === undefined || signed.reactions.length === 0 ? {} : { reactions: signed.reactions }),
            ...(signed?.edited === undefined ? {} : { edited: signed.edited }),
            ...(wire.payload === undefined ? {} : { line: { key: wire.payload.key, params } }),
            ...(wire.expiresAt === undefined ? {} : { expiresAt: Date.parse(wire.expiresAt) }),
            ...(wire.read === true ? { read: true } : {}),
            ...(signed?.voice === undefined ? {} : { voice: signed.voice }),
            ...(signed?.file === undefined ? {} : { file: signed.file }),
            ...(signed?.album === undefined ? {} : { album: signed.album }),
            ...(wire.played === true ? { played: true } : {}),
            ...(wire.heard === true ? { heard: true } : {}),
            ...(wire.rank === undefined ? {} : { rank: wire.rank }),
            at: wire.clientAt === undefined ? Date.parse(wire.at) : Date.parse(wire.clientAt),
            ref: wire.payload === undefined
                ? null
                : {
                    ...(said.game === undefined ? {} : { game: said.game as NonNullable<Message['ref']>['game'] }),
                    ...(said.tableId === undefined ? {} : { tableId: said.tableId }),
                    ...(said.winners === undefined ? {} : { winners: said.winners })
                }
        });
    };

    /**
     * One message, opened if it is sealed and this browser can open it.
     *
     * A line the server authored is not sealed and never was - it is `{ key, params }` rendered
     * through the catalogue - so it passes through untouched. Only `text` goes near the crypto.
     */
    const opens = new Map<string, OpenedMessage>();

    const openCached = async (
        born: number,
        wire: ChatMessage,
        keyFor: (epoch: number) => Promise<Uint8Array | null>
    ) =>
    {
        const key = sealedAs(wire);
        const held = opens.get(key);

        if (held !== undefined)
        {
            return held;
        }

        const fresh = await openMessage(wire.conversationId, wire, keyFor);

        if ('text' in fresh && born === age)
        {
            opens.set(key, fresh);

            for (const old of opens.keys())
            {
                if (opens.size <= ARCHIVE_MAX)
                {
                    break;
                }
                opens.delete(old);
            }
        }

        return fresh;
    };

    const zero = async (given: readonly Promise<Uint8Array | null>[]) =>
    {
        for (const bytes of await Promise.all(given.map((one) => one.catch(() => null))))
        {
            bytes?.fill(0);
        }
    };

    const openHeld = async (born: number, id: string, wire: ChatMessage) =>
    {
        if (wire.conversationId !== id)
        {
            return asMessage(born, wire, '', 'tampered');
        }

        const given: Promise<Uint8Array | null>[] = [];

        try
        {
            return await openOne(born, wire, (epoch) =>
            {
                const fetching = heldKey(id, epoch);
                given.push(fetching);
                return fetching;
            });
        }
        finally
        {
            await zero(given);
        }
    };

    const openOne = async (
        born: number,
        wire: ChatMessage,
        keyFor: (epoch: number) => Promise<Uint8Array | null>
    ): Promise<Message> =>
    {
        if (wire.kind !== 'text' && wire.kind !== 'voice' && wire.kind !== 'file')
        {
            return asMessage(born, wire, '', null);
        }

        // Gone is gone, whatever the row says. The expiry is signed into the envelope, so a server
        // serving a message past its moment is refused here rather than trusted - which is the only
        // reason the promise means anything.
        if (wire.expiresAt !== undefined && Date.parse(wire.expiresAt) <= runtime().clock.now())
        {
            return asMessage(born, wire, '', 'expired');
        }

        const read = await openCached(born, wire, keyFor);

        if (!('text' in read))
        {
            return asMessage(born, wire, '', read.failure);
        }

        if (wire.kind === 'voice')
        {
            return openVoice(born, wire, read, keyFor);
        }

        if (wire.kind === 'file')
        {
            return openSent(born, wire, read, keyFor);
        }

        const body = decodeText(read.text);

        if (body === null)
        {
            return asMessage(born, wire, '', 'tampered');
        }

        const edit = await openEdit(born, wire, read.from, keyFor);

        return asMessage(born, wire, edit?.words ?? body.text, null, {
            from: read.from,
            frankingKey: read.frankingKey,
            plain: read.text,
            ...(body.reply === undefined ? {} : { reply: body.reply }),
            ...(body.fwd === true ? { fwd: true as const } : {}),
            reactions: await openReactions(born, wire, keyFor),
            ...(edit === null ? {} : { edited: edit.edited })
        });
    };

    /**
     * A voice message, once its envelope has opened: its document has to be a voice message's, exactly,
     * and name the file the row names in the clear, or a server could move a message onto another file.
     */
    const openVoice = async (
        born: number,
        wire: ChatMessage,
        read: { text: string; frankingKey: string; from: string },
        keyFor: (epoch: number) => Promise<Uint8Array | null>
    ) =>
    {
        const body = decodeVoice(read.text);
        const wave = body === null ? null : decodeWave(body.voice.wave);

        if (body === null || wave === null || body.voice.id !== wire.voice)
        {
            return asMessage(born, wire, '', 'tampered');
        }

        return asMessage(born, wire, '', null, {
            from: read.from,
            frankingKey: read.frankingKey,
            plain: read.text,
            ...(body.reply === undefined ? {} : { reply: body.reply }),
            ...(body.fwd === true ? { fwd: true as const } : {}),
            reactions: await openReactions(born, wire, keyFor),
            voice: { ...body.voice, wave }
        });
    };

    /**
     * A photo, a video or a file, once its envelope has opened: its document has to be one, exactly,
     * and name the file the row names in the clear. Its caption is the message's words, so it is
     * searched, quoted and summed up as a line's are. It is an album's only where its document and its
     * row name the same album: a server that moved it into another, or out of its own, gets it drawn
     * alone.
     */
    const openSent = async (
        born: number,
        wire: ChatMessage,
        read: { text: string; frankingKey: string; from: string },
        keyFor: (epoch: number) => Promise<Uint8Array | null>
    ) =>
    {
        const body = decodeFile(read.text);

        if (body === null || body.file.id !== wire.file || body.file.as !== wire.fileAs)
        {
            return asMessage(born, wire, '', 'tampered');
        }

        return asMessage(born, wire, body.caption ?? '', null, {
            from: read.from,
            frankingKey: read.frankingKey,
            plain: read.text,
            ...(body.reply === undefined ? {} : { reply: body.reply }),
            ...(body.fwd === true ? { fwd: true as const } : {}),
            reactions: await openReactions(born, wire, keyFor),
            file: body.file,
            ...(body.album === undefined || body.album.id !== wire.album ? {} : { album: body.album })
        });
    };

    /**
     * What a line says now: its newest edit by whoever wrote it, opened and checked as the line
     * was. An edit by anybody else, about another line, that has run out or that will not open is
     * no edit at all, whatever the server handed over with the line.
     */
    const openEdit = async (
        born: number,
        wire: ChatMessage,
        author: string,
        keyFor: (epoch: number) => Promise<Uint8Array | null>
    ) =>
    {
        const now = runtime().clock.now();
        let newest: { words: string; edited: NonNullable<Message['edited']> } | null = null;

        for (const one of wire.edits ?? [])
        {
            if (one.expiresAt !== undefined && Date.parse(one.expiresAt) <= now)
            {
                continue;
            }

            const found = await openCached(born, one, keyFor);
            const words = 'text' in found && found.from === author ? decodeEdit(found.text, one.target) : null;
            const at = Date.parse(one.clientAt);

            if (words !== null && 'text' in found && (newest === null || at > newest.edited.at))
            {
                newest = { words, edited: { id: one.id, at, plain: found.text, frankingKey: found.frankingKey } };
            }
        }

        return newest;
    };

    const openReactions = async (
        born: number,
        wire: ChatMessage,
        keyFor: (epoch: number) => Promise<Uint8Array | null>
    ): Promise<Reaction[]> =>
    {
        const now = runtime().clock.now();
        const live = (wire.reactions ?? []).filter((one) => one.expiresAt === undefined || Date.parse(one.expiresAt) > now);

        const opened = await Promise.all(live.map(async (one): Promise<Reaction | null> =>
        {
            const found = await openCached(born, one, keyFor);

            if (!('text' in found))
            {
                return null;
            }

            const emoji = decodeReaction(found.text, one.target);

            return emoji === null ? null : { id: one.id, from: found.from, emoji };
        }));

        return opened.filter((one): one is Reaction => one !== null);
    };

    const deliver = async (
        conversationId: string,
        from: string,
        plain: string,
        at: number,
        expiresAt: number,
        kind: 'text' | 'voice' | 'file' | 'reaction' | 'edit',
        target?: string,
        id?: string,
        voice?: string,
        file?: { id: string; as: FileAs }
    ) =>
    {
        const secrets = await keyStore().secrets();

        if (secrets === null)
        {
            throw new SealFailure('no-keys', null);
        }

        for (const attempt of [0, 1])
        {
            const epoch = await currentEpoch(conversationId, from);

            if (!epoch.ok)
            {
                throw new SealFailure(epoch.failure, epoch.blocked);
            }

            const sealed = await sealForSend(epoch, secrets, conversationId, plain, at, expiresAt, kind, id);
            forget(epoch.key);

            try
            {
                await client.chat.send({
                    params: { id: conversationId },
                    input: { ...sealed, ...(target === undefined ? {} : { target }), ...(voice === undefined ? {} : { voice }), ...(file === undefined ? {} : { file: file.id, fileAs: file.as }) }
                });
                return;
            }
            catch (error)
            {
                if (attempt === 1 || !(error instanceof ApiError) || error.status !== 409)
                {
                    throw error;
                }
            }
        }
    };

    /**
     * Seals every item of an album under one read of the epoch, each with the next number this device
     * may use after the one before it, and sends them in one request. A number taken meanwhile (a
     * line from another tab) is the one case tried again, against a fresh read, as a line's is.
     */
    const deliverAlbum = async (
        conversationId: string,
        from: string,
        album: string,
        items: readonly { plain: string; at: number; id: string; file: { id: string; as: FileAs } }[],
        expiresAt: number
    ) =>
    {
        const secrets = await keyStore().secrets();

        if (secrets === null)
        {
            throw new SealFailure('no-keys', null);
        }

        for (const attempt of [0, 1])
        {
            const epoch = await currentEpoch(conversationId, from);

            if (!epoch.ok)
            {
                throw new SealFailure(epoch.failure, epoch.blocked);
            }

            const messages = [];

            try
            {
                for (const [place, item] of items.entries())
                {
                    const sealed = await sealForSend({ ...epoch, nextSeq: epoch.nextSeq + place }, secrets, conversationId, item.plain, item.at, expiresAt, 'file', item.id);

                    messages.push({ ...sealed, file: item.file.id, fileAs: item.file.as });
                }
            }
            finally
            {
                forget(epoch.key);
            }

            try
            {
                await client.chat.album({ params: { id: conversationId }, input: { album, messages } });
                return;
            }
            catch (error)
            {
                if (attempt === 1 || !(error instanceof ApiError) || error.status !== 409)
                {
                    throw error;
                }
            }
        }
    };

    const asConversation = (wire: {
        id: string;
        kind: string;
        members: string[];
        game?: string;
        title?: string;
        groupId?: string;
        tableId?: string;
        pinned: boolean;
        expireAfter?: number;
        quiet?: true;
    }): Conversation => ({
        id: wire.id,
        kind: wire.kind as Conversation['kind'],
        participants: wire.members,
        groupId: wire.groupId ?? null,
        tableId: wire.tableId ?? null,
        game: (wire.game ?? null) as Conversation['game'],
        title: null,
        pinned: wire.pinned,
        lastReadAt: 0,
        expireAfter: wire.expireAfter ?? null,
        quiet: wire.quiet === true
    });

    const source: ChatSource = {
        async conversations(scope, _signal, pages = 1)
        {
            openedFor = scope.me;

            const born = age;
            const wires: Awaited<ReturnType<typeof client.chat.list>>['conversations'] = [];
            let cursor: string | undefined;
            let read = 0;

            do
            {
                const answer = await client.chat.list({ query: cursor === undefined ? {} : { cursor } });

                wires.push(...answer.conversations.filter((row) => !wires.some((held) => held.id === row.id)));
                cursor = answer.cursor;
                read += 1;
            }
            while (cursor !== undefined && read < pages);

            return {
                rows: await Promise.all(wires.map(async (row) => ({
                    conversation: asConversation(row),
                    last: row.last === undefined
                        ? null
                        : await openHeld(born, row.id, row.last),
                    unread: row.unread
                }))),
                more: cursor !== undefined
            };
        },

        async thread(id, scope, _signal, wanted = THREAD_PAGE)
        {
            openedFor = scope.me;

            const born = age;

            const walk = async (): Promise<{ wires: ChatMessage[]; earlier: boolean; pinned: ChatMessage[] }> =>
            {
                const wires: ChatMessage[] = [];
                let pinned: ChatMessage[] = [];
                let cursor: string | undefined;
                let earlier: boolean;

                do
                {
                    const limit = String(Math.min(wanted - wires.length, THREAD_MOST));
                    const page = await client.chat.messages({ params: { id }, query: cursor === undefined ? { limit } : { limit, cursor } });

                    if (cursor === undefined)
                    {
                        pinned = (page.pins ?? []).map((pin) => pin.message);
                    }

                    wires.unshift(...page.messages);
                    earlier = page.hasMore;
                    cursor = page.hasMore ? page.cursor : undefined;
                }
                while (cursor !== undefined && wires.length < wanted);

                return { wires, earlier, pinned };
            };

            const [page, secrets, mine] = await Promise.all([walk(), keyStore().secrets(), keyStore().load()]);

            // One key per epoch for the whole page. A thread that spans a rotation touches two, and
            // fetching one per message would ask the server for the same wrap forty times.
            const keys = new Map<number, Promise<Uint8Array | null>>();

            const keyFor = (epoch: number) =>
            {
                const held = keys.get(epoch);
                if (held !== undefined)
                {
                    return held;
                }

                const fetching = secrets === null || mine === null
                    ? Promise.resolve(null)
                    : historicalKey(id, epoch, mine.id, secrets);

                keys.set(epoch, fetching);
                return fetching;
            };

            try
            {
                const [messages, pins] = await Promise.all([
                    Promise.all(page.wires.map((wire) => openOne(born, wire, keyFor))),
                    Promise.all(page.pinned.map((wire) => openOne(born, wire, keyFor)))
                ]);

                return { messages, earlier: page.earlier, pins };
            }
            finally
            {
                await zero([...keys.values()]);
            }
        },

        async media(id, scope, kind, cursor)
        {
            openedFor = scope.me;

            const born = age;
            const [page, secrets, mine] = await Promise.all([
                client.chat.media({ params: { id }, query: cursor === undefined ? { kind } : { kind, cursor } }),
                keyStore().secrets(),
                keyStore().load()
            ]);
            const keys = new Map<number, Promise<Uint8Array | null>>();

            const keyFor = (epoch: number) =>
            {
                let held = keys.get(epoch);

                if (held === undefined)
                {
                    held = secrets === null || mine === null ? Promise.resolve(null) : historicalKey(id, epoch, mine.id, secrets);
                    keys.set(epoch, held);
                }

                return held;
            };

            try
            {
                const messages = await Promise.all(page.messages.map((wire) => openOne(born, wire, keyFor)));

                return { messages, ...(page.cursor === undefined ? {} : { cursor: page.cursor }) };
            }
            finally
            {
                await zero([...keys.values()]);
            }
        },

        /**
         * Seals what somebody typed and sends the envelope.
         *
         * A rejected send is a rejected send: the store above refreshes from the source, so a
         * failure here means the message does not appear, which is the truthful outcome. The one
         * recoverable case is a sequence number this device has already used - somebody sent from
         * another tab - and that is retried once against a freshly read epoch.
         */
        async post(message, expiresAt = 0)
        {
            const plain = encodeText({
                text: String(message.text),
                ...(message.reply === undefined ? {} : { reply: message.reply }),
                ...(message.forwarded === true ? { fwd: true as const } : {})
            });

            await deliver(message.conversationId, message.from, plain, message.at, expiresAt, 'text', undefined, message.id === '' ? undefined : message.id);
        },

        async postVoice(message, expiresAt, file)
        {
            const voice = message.voice;

            if (voice === undefined)
            {
                throw new TypeError('A voice message names its file.');
            }

            if (file.body !== null)
            {
                await voiceFiles().upload(voice.id, file.body, file.progress);
                file.uploaded();
            }

            const plain = encodeVoice({
                voice: { id: voice.id, key: voice.key, iv: voice.iv, mime: voice.mime, ms: voice.ms, wave: encodeWave(voice.wave), bytes: voice.bytes },
                ...(message.reply === undefined ? {} : { reply: message.reply }),
                ...(message.forwarded === true ? { fwd: true as const } : {})
            });

            await deliver(message.conversationId, message.from, plain, message.at, expiresAt, 'voice', undefined, message.id, voice.id);
        },

        async postFile(message, expiresAt, upload)
        {
            const file = message.file;

            if (file === undefined)
            {
                throw new TypeError('A file message names its file.');
            }

            if (upload.body !== null)
            {
                await chatFiles().upload(file.id, upload.body, upload.progress);
                upload.uploaded();
            }

            const plain = encodeFile({
                file,
                ...(message.text === '' ? {} : { caption: message.text }),
                ...(message.reply === undefined ? {} : { reply: message.reply }),
                ...(message.forwarded === true ? { fwd: true as const } : {})
            });

            await deliver(message.conversationId, message.from, plain, message.at, expiresAt, 'file', undefined, message.id, undefined, { id: file.id, as: file.as });
        },

        async postAlbum(messages, expiresAt, uploads)
        {
            const album = messages.length === 0 ? undefined : messages[0].album?.id;
            const items = messages.filter((one): one is Message & { file: Attachment; album: AlbumMark } =>
                one.file !== undefined && one.album !== undefined && one.album.id === album);

            if (album === undefined || items.length !== messages.length || uploads.length !== messages.length)
            {
                throw new TypeError('An album names every one of its files.');
            }

            for (const [place, message] of items.entries())
            {
                const upload = uploads[place];

                if (upload.body !== null)
                {
                    await chatFiles().upload(message.file.id, upload.body, upload.progress);
                    upload.uploaded();
                }
            }

            await deliverAlbum(items[0].conversationId, items[0].from, album, items.map((message) => ({
                id: message.id,
                at: message.at,
                file: { id: message.file.id, as: message.file.as },
                plain: encodeFile({
                    file: message.file,
                    album: message.album,
                    ...(message.text === '' ? {} : { caption: message.text }),
                    ...(message.reply === undefined ? {} : { reply: message.reply }),
                    ...(message.forwarded === true ? { fwd: true as const } : {})
                })
            })), expiresAt);
        },

        async played(conversationId, messageId)
        {
            await client.chat.played({ params: { id: conversationId, messageId } });
        },

        async react(conversationId, from, target, emoji, at, expiresAt)
        {
            await deliver(conversationId, from, encodeReaction({ react: emoji, on: target }), at, expiresAt, 'reaction', target);
        },

        async edit(conversationId, from, target, words, at, expiresAt)
        {
            await deliver(conversationId, from, encodeEdit({ edit: words, on: target }), at, expiresAt, 'edit', target);
        },

        async remove(conversationId, messageId)
        {
            await client.chat.remove({ params: { id: conversationId, messageId } });
            archive.delete(messageId);
        },

        async removeAlbum(conversationId, album)
        {
            await client.chat.removeAlbum({ params: { id: conversationId, album } });

            for (const [id, message] of archive)
            {
                if (message.conversationId === conversationId && message.album?.id === album)
                {
                    archive.delete(id);
                }
            }
        },

        async pinLine(conversationId, messageId)
        {
            await client.chat.pinLine({ params: { id: conversationId }, input: { messageId } });
        },

        async unpinLine(conversationId, messageId)
        {
            await client.chat.unpinLine({ params: { id: conversationId, messageId } });
        },

        async openDirect(_scope, personId)
        {
            const answer = await client.chat.direct({ input: { id: personId } });
            return answer.id;
        },

        /**
         * What this DEVICE holds, for the caller it was opened for.
         *
         * Filtered by `scope.me` as well as by expiry. The identity check is belt to `forgetArchive`'s
         * braces: if a source somehow outlives the account it was filled for, it answers nothing
         * rather than handing one person's messages to another.
         *
         * Expiry is filtered HERE rather than only when a message is read, because a message that
         * runs out while it is sitting in this Map is never read again - the server stops returning
         * it - so nothing would ever come back to evict it, and it would stay findable by its words
         * forever. That is precisely what the room agreed would not happen.
         */
        archive(scope)
        {
            if (scope.me !== '' && openedFor !== '' && scope.me !== openedFor)
            {
                return [];
            }

            const now = runtime().clock.now();

            for (const [id, message] of archive)
            {
                if (message.expiresAt !== undefined && message.expiresAt <= now)
                {
                    archive.delete(id);
                }
            }

            return [...archive.values()].sort(byAt);
        },

        reset()
        {
            age += 1;
            archive.clear();
            opens.clear();
            openedFor = '';
        }
    };

    live.add(source);
    return source;
}
