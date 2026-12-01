import { NotFoundError } from '@azerothjs/http';
import type { DataSource } from 'typeorm';
import type { WriteListener } from '../../core/realtime/live.ts';
import { createPeerDevices, type PeerDeviceRow } from '../devices/devices.peers.ts';
import type { createDeviceService } from '../devices/devices.service.ts';
import type { ConversationDevices } from '../devices/devices.types.ts';
import type { createSocialService } from '../friends/friends.service.ts';
import type { GroupRow, createGroupService } from '../groups/groups.service.ts';
import type { createNotifyService } from '../notifications/notifications.service.ts';
import { createEpochService } from './chat.epochs.ts';
import { threadSize } from './chat.pages.ts';
import type { ConversationRow, MessageRow, createChatService } from './chat.service.ts';
import type { ChatMessage, ChatPort, ChatRelation, ConversationSummary } from './chat.types.ts';

/** What createChatPort is given by the composition root. */
export interface ChatPortDeps
{
    chat: ReturnType<typeof createChatService>;
    device: ReturnType<typeof createDeviceService>;
    live?: WriteListener;
    group: ReturnType<typeof createGroupService>;
    notify: ReturnType<typeof createNotifyService>;
    wake: (userId: string) => void;
    announce: (row: GroupRow, actor: string | null, what: 'created' | 'joined' | 'left' | 'removed' | 'renamed' | 'owner' | 'closed' | 'opened' | 'photo' | 'pinned', params: Record<string, string>) => Promise<void>;
    courtesy: (what: string, run: () => Promise<void>) => Promise<void>;
    social: ReturnType<typeof createSocialService>;
    db: DataSource;
}

/** Chat: sealed conversations, their messages, files, voice notes and keys: the port the routes call. */
export function createChatPort({ chat, device, live, group, notify, wake, announce, courtesy, social, db }: ChatPortDeps): ChatPort
{
    const asMessage = (row: MessageRow) =>
    {
        const message: ChatMessage = {
            id: row.id,
            conversationId: row.conversation_id,
            kind: row.kind,
            at: row.created_at.toISOString()
        };
        if (row.sender !== null)
        {
            message.from = row.sender;
        }
        if (row.body !== null)
        {
            message.body = row.body;
        }
        if (row.payload !== null)
        {
            message.payload = row.payload as ChatMessage['payload'];
        }

        // The envelope travels whole or not at all, which the CHECK constraints already hold: a
        // recipient rebuilds the AAD from these fields and a partial one verifies against nothing.
        if (row.epoch !== null && row.seq !== null && row.iv !== null
            && row.sender_device_id !== null && row.signature !== null && row.client_at !== null
            && row.sender_account_id !== null)
        {
            message.epoch = row.epoch;
            message.seq = Number(row.seq);
            message.iv = row.iv;
            message.senderDeviceId = row.sender_device_id;
            message.senderAccountId = row.sender_account_id;
            message.signature = row.signature;
            message.clientAt = row.client_at.toISOString();

            if (row.commitment !== null)
            {
                message.commitment = row.commitment;
            }
        }

        if (row.expires_at !== null)
        {
            message.expiresAt = row.expires_at.toISOString();
        }

        if (row.seen === true)
        {
            message.read = true;
        }

        if (row.voice_id !== null)
        {
            message.voice = row.voice_id;
        }

        if (row.file_id !== null)
        {
            message.file = row.file_id;
        }

        if (row.file_as !== null)
        {
            message.fileAs = row.file_as;
        }

        if (row.album_id !== null)
        {
            message.album = row.album_id;
        }

        if (row.played === true)
        {
            message.played = true;
        }

        if (row.heard === true)
        {
            message.heard = true;
        }

        return message;
    };

    /** Rows about other rows, by the row each is about. */
    const asRelations = (rows: MessageRow[]) =>
    {
        const on = new Map<string, ChatRelation[]>();

        for (const row of rows)
        {
            if (row.target_id === null || row.body === null || row.epoch === null || row.seq === null || row.iv === null
                || row.sender_device_id === null || row.sender_account_id === null || row.signature === null
                || row.client_at === null || row.commitment === null)
            {
                continue;
            }

            const relation: ChatRelation = {
                id: row.id,
                conversationId: row.conversation_id,
                kind: row.kind,
                target: row.target_id,
                body: row.body,
                at: row.created_at.toISOString(),
                epoch: row.epoch,
                seq: Number(row.seq),
                iv: row.iv,
                senderDeviceId: row.sender_device_id,
                senderAccountId: row.sender_account_id,
                signature: row.signature,
                clientAt: row.client_at.toISOString(),
                commitment: row.commitment,
                ...(row.sender === null ? {} : { from: row.sender }),
                ...(row.expires_at === null ? {} : { expiresAt: row.expires_at.toISOString() })
            };

            on.set(row.target_id, [...(on.get(row.target_id) ?? []), relation]);
        }

        return on;
    };

    const asConversation = (row: ConversationRow) =>
    {
        const summary: ConversationSummary = {
            id: row.id,
            kind: row.kind,
            members: row.members,
            pinned: row.pinned,
            unread: row.unread
        };
        if (row.game !== null)
        {
            summary.game = row.game;
        }
        if (row.title !== null)
        {
            summary.title = row.title;
        }
        if (row.group_slug !== null)
        {
            summary.groupId = row.group_slug;
        }
        if (row.table_id !== null)
        {
            summary.tableId = row.table_id;
        }
        if (row.expire_after !== null)
        {
            summary.expireAfter = row.expire_after;
        }
        if (row.quiet)
        {
            summary.quiet = true;
        }
        if (row.last_id !== null && row.last_at !== null && row.last_kind !== null)
        {
            summary.last = asMessage({
                id: row.last_id,
                conversation_id: row.id,
                kind: row.last_kind,
                body: row.last_body,
                payload: row.last_payload,
                sender: row.last_from,
                sender_account_id: row.last_sender_account_id,
                created_at: row.last_at,
                epoch: row.last_epoch,
                seq: row.last_seq,
                iv: row.last_iv,
                sender_device_id: row.last_sender_device_id,
                signature: row.last_signature,
                client_at: row.last_client_at,
                commitment: row.last_commitment,
                frank: row.last_frank,
                expires_at: row.last_expires_at,
                target_id: null,
                voice_id: row.last_voice_id,
                file_id: row.last_file_id,
                file_as: row.last_file_as,
                album_id: row.last_album_id,
                seen: row.last_seen
            });

            const edited = row.edit_id === null || row.edit_at === null ? undefined : asRelations([{
                id: row.edit_id,
                conversation_id: row.id,
                kind: 'edit',
                body: row.edit_body,
                payload: null,
                sender: row.last_from,
                sender_account_id: row.last_sender_account_id,
                created_at: row.edit_at,
                epoch: row.edit_epoch,
                seq: row.edit_seq,
                iv: row.edit_iv,
                sender_device_id: row.edit_sender_device_id,
                signature: row.edit_signature,
                client_at: row.edit_client_at,
                commitment: row.edit_commitment,
                frank: null,
                expires_at: row.edit_expires_at,
                target_id: row.last_id,
                voice_id: null,
                file_id: null,
                file_as: null,
                album_id: null
            }]).get(row.last_id);

            if (edited !== undefined)
            {
                summary.last.edits = edited;
            }
        }
        return summary;
    };

    const peers = createPeerDevices(db);

    const epochs = createEpochService(db);

    /**
     * Folds the join back into one entry per member.
     *
     * The LEFT JOIN gives one row per (member, device) and one null-device row for a member with
     * none. Grouping here rather than in SQL keeps the empty case obvious: the member is created
     * with an empty array the first time their handle is seen, and a null device id simply adds
     * nothing to it.
     */
    const asConversationDevices = (rows: PeerDeviceRow[]): ConversationDevices =>
    {
        const byHandle = new Map<string, ConversationDevices['members'][number]>();

        for (const row of rows)
        {
            let member = byHandle.get(row.handle);
            if (member === undefined)
            {
                member = {
                    accountId: row.account_id,
                    handle: row.handle,
                    ...(row.wallet_address === null ? {} : { address: row.wallet_address }),
                    devices: []
                };
                byHandle.set(row.handle, member);
            }

            // Every proof field is non-null together by CHECK constraint, so one test covers the
            // set; the casts are the compiler catching up with what the database already refuses.
            if (row.device_id !== null && row.attested !== null && row.attested_address !== null)
            {
                member.devices.push({
                    id: row.device_id,
                    exchangeKey: row.exchange_key!,
                    signingKey: row.signing_key!,
                    attested: row.attested,
                    address: row.attested_address,
                    message: row.attested_message!,
                    signature: row.attested_signature!
                });
            }
        }

        // The address anchors a device attestation, so a member with no device has nothing for it to
        // anchor; leaving it out for everyone also keeps a system player, which has no wallet, unmarked.
        return {
            members: [...byHandle.values()].map(({ address, ...member }) =>
                member.devices.length === 0 || address === undefined ? member : { ...member, address })
        };
    };

    return {
        async list(me, cursor)
        {
            const page = await chat.list(me, cursor);

            return {
                conversations: page.rows.map(asConversation),
                ...(page.cursor === undefined ? {} : { cursor: page.cursor })
            };
        },

        /**
         * Membership IS the authorisation, exactly as it is for reading the messages.
         *
         * `mustBeMember` throws the same NotFoundError a missing conversation does, so an id
         * cannot be probed for existence by asking who is in it.
         */
        async devices(me, conversationId)
        {
            await chat.mustBeMember(me, conversationId);
            return asConversationDevices(await peers.forConversation(conversationId));
        },

        /**
         * Who could have signed what is in this thread - including devices since revoked.
         *
         * The same guard, because it publishes the same class of fact. What it does NOT do is
         * filter by revocation: a device that signed in March and was signed out in April
         * still signed it, and a reader who cannot check that signature has a thread whose
         * provenance evaporated because somebody replaced a laptop.
         */
        async signers(me, conversationId)
        {
            await chat.mustBeMember(me, conversationId);

            const rows = await peers.signersFor(conversationId);

            return {
                signers: rows.map((row) => ({
                    accountId: row.account_id,
                    handle: row.handle,
                    id: row.device_id,
                    exchangeKey: row.exchange_key,
                    signingKey: row.signing_key,
                    revoked: row.revoked,
                    attested: row.attested,
                    address: row.attested_address,
                    message: row.attested_message,
                    signature: row.attested_signature
                }))
            };
        },

        async epoch(me, sessionId, conversationId, epoch, asDeviceId)
        {
            await chat.mustBeMember(me, conversationId);

            const wanted = epoch === undefined ? null : Number(epoch);

            if (wanted !== null && (!Number.isSafeInteger(wanted) || wanted < 1))
            {
                throw new NotFoundError('That epoch does not exist in this conversation.');
            }

            // The caller names its device and this checks the device is theirs - the same
            // authorisation `mint` does. Falling back to the session's device keeps a browser
            // that has not said which one working, but it is no longer the only way to be
            // answered: a session created by signing in carries no device at all, and a browser
            // that already holds keys is never offered the enrolment that would set one.
            const asking = asDeviceId === undefined
                ? await device.deviceOfSession(sessionId)
                : asDeviceId;

            if (asking !== null && asDeviceId !== undefined && await epochs.mine(me, asking) === null)
            {
                throw new NotFoundError('There is no device of yours under that id.');
            }

            const state = await epochs.state(conversationId, asking, wanted);

            return {
                ...(state.epoch === null ? {} : {
                    epoch: state.epoch.epoch,
                    mintedBy: state.epoch.minted_by,
                    recipients: state.epoch.recipients,
                    signature: state.epoch.signature,
                    confirmation: state.epoch.confirmation
                }),
                ...(state.wrapped === null ? {} : {
                    wrapped: { ephemeralKey: state.wrapped.ephemeral_key, wrapped: state.wrapped.wrapped }
                }),
                nextSeq: state.nextSeq,
                eligible: state.eligible,
                stale: state.stale
            };
        },

        /**
         * Claims the next epoch for this conversation.
         *
         * Wallet sign-in does not bind a session to an existing device. The epoch service
         * instead verifies that the named device belongs to this account and signed the
         * commitment, proving possession of its private key.
         */
        async mint(me, conversationId, input)
        {
            await chat.mustBeMember(me, conversationId);

            const minted = await epochs.mint(me, conversationId, input);

            if (minted)
            {
                // Everybody in the thread needs to know there is a new key to fetch before
                // they can read the next line. The doorbell says the conversation changed;
                // the store re-reads the epoch through the route that already exists.
                live?.chatChanged(conversationId);
            }

            return { minted, epoch: input.epoch };
        },

        async messages(me, conversationId, cursor, limit)
        {
            const page = await chat.messages(me, conversationId, cursor, threadSize(limit));
            const reactions = asRelations(page.reactions);
            const edits = asRelations(page.edits);
            const takable = (row: MessageRow) => row.kind === 'text' || row.kind === 'voice' || row.kind === 'file';
            const staff = await group.staffIn(conversationId);
            const edited = (row: Parameters<typeof asMessage>[0]) =>
            {
                const changed = edits.get(row.id);
                const rank = !takable(row) || row.sender_account_id === null ? undefined : staff.get(row.sender_account_id);

                return {
                    ...asMessage(row),
                    ...(changed === undefined ? {} : { edits: changed }),
                    ...(rank === undefined ? {} : { rank })
                };
            };

            return {
                messages: page.messages.map((row) =>
                {
                    const on = reactions.get(row.id);
                    return { ...edited(row), ...(on === undefined ? {} : { reactions: on }) };
                }),
                hasMore: page.hasMore,
                ...(page.cursor === undefined ? {} : { cursor: page.cursor }),
                ...(page.pins === null ? {} : {
                    pins: page.pins.map((row) => ({
                        message: edited(row),
                        ...(row.pinned_by === null ? {} : { by: row.pinned_by }),
                        at: row.pinned_at.toISOString()
                    }))
                })
            };
        },

        async send(me, sessionId, conversationId, input)
        {
            const message = asMessage(
                await chat.send(me, conversationId, await device.deviceOfSession(sessionId), input)
            );

            // A reaction or an edit changes a line already in the room: everybody there reads it
            // again, and nobody is told anything new happened.
            if (input.kind === 'reaction' || input.kind === 'edit')
            {
                live?.chatChanged(conversationId);
                return message;
            }

            const told = await notify.tellAll(await chat.recipients(conversationId), {
                kind: 'message',
                actorId: me,
                ref: { conversationId },
                dedupeKey: `chat:${ conversationId }`,
                messageIds: [message.id]
            });

            for (const recipient of told)
            {
                live?.selfChanged(recipient, 'notifications');
                wake(recipient);
            }

            live?.chatChanged(conversationId);
            return message;
        },

        async sendAlbum(me, sessionId, conversationId, input)
        {
            const rows = await chat.sendAlbum(me, conversationId, await device.deviceOfSession(sessionId), input.album, input.messages);

            const told = await notify.tellAll(await chat.recipients(conversationId), {
                kind: 'message',
                actorId: me,
                ref: { conversationId },
                dedupeKey: `chat:${ conversationId }`,
                messageIds: rows.map((row) => row.id)
            });

            for (const recipient of told)
            {
                live?.selfChanged(recipient, 'notifications');
                wake(recipient);
            }

            live?.chatChanged(conversationId);
            return { messages: rows.map(asMessage) };
        },

        async remove(me, conversationId, messageId)
        {
            await chat.remove(me, conversationId, messageId, group);
            live?.chatChanged(conversationId);
        },

        async removeAlbum(me, conversationId, album)
        {
            await chat.removeAlbum(me, conversationId, album, group);
            live?.chatChanged(conversationId);
        },

        async media(me, conversationId, kind, cursor)
        {
            const page = await chat.media(me, conversationId, kind, cursor);

            return { messages: page.messages.map(asMessage), ...(page.cursor === undefined ? {} : { cursor: page.cursor }) };
        },

        async pinLine(me, conversationId, messageId)
        {
            if (!await chat.pin(me, conversationId, messageId, true, group))
            {
                return;
            }

            const groupId = await chat.groupOf(conversationId);
            const row = groupId === null ? null : await group.byId(me, groupId);
            if (row !== null)
            {
                await announce(row, me, 'pinned', {});
            }
            live?.chatChanged(conversationId);
        },

        async unpinLine(me, conversationId, messageId)
        {
            if (await chat.pin(me, conversationId, messageId, false, group))
            {
                live?.chatChanged(conversationId);
            }
        },

        storeVoice: (me, id, bytes) => chat.storeVoice(me, id, bytes),

        voiceFile: (me, id) => chat.voiceFile(me, id),

        storeFile: (me, id, bytes) => chat.storeFile(me, id, bytes),

        file: (me, id) => chat.file(me, id),

        async played(me, conversationId, messageId)
        {
            const play = await chat.played(me, conversationId, messageId);

            live?.chatSeen(conversationId, me);

            if (play.first && play.sender !== null && play.sender !== me)
            {
                live?.chatSeen(conversationId, play.sender);
            }
        },

        /**
         * Changes how long messages in this room last, and SAYS SO in the thread.
         *
         * The line is the point. A rule about how long words survive is not something to alter
         * behind somebody's back, and a change nobody can see is one people discover by
         * noticing their history is shorter than they remember.
         */
        async setExpiry(me, conversationId, seconds)
        {
            const set = await chat.setExpiry(me, conversationId, seconds);

            await chat.post(
                conversationId,
                'system',
                set === null
                    ? { key: 'chat.line.expiry.off', params: {} }
                    : { key: 'chat.line.expiry.on', params: { name: String(set) } },
                me
            );

            live?.chatChanged(conversationId);
            return set;
        },

        async markRead(me, conversationId)
        {
            const read = await chat.markRead(me, conversationId);

            live?.chatSeen(conversationId, me);

            for (const sender of read.passed)
            {
                live?.chatSeen(conversationId, sender);
            }

            await courtesy('message notice read', async () =>
            {
                if (await notify.readUpTo(me, 'message', `chat:${ conversationId }`, read.at))
                {
                    live?.selfChanged(me, 'notifications');
                }
            });
        },

        async setPinned(me, conversationId, pinned)
        {
            await chat.setPinned(me, conversationId, pinned);
            live?.chatSeen(conversationId, me);
        },

        async openDirect(me, handle)
        {
            const other = await social.personByHandle(handle);
            if (other === null)
            {
                throw new NotFoundError('No account with that name.');
            }
            const conversationId = await chat.openDirect(me, other.id);
            live?.chatChanged(conversationId);
            return conversationId;
        }
    };
}
