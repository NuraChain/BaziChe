import { feature } from '@azerothjs/http/api';
import type { SessionGuard } from '../../core/http/auth.ts';
import { ack, cursorQuery } from '../../core/lib/wire.ts';
import { conversationDevices, conversationSigners } from '../devices/devices.contract.ts';
import {
    albumInput,
    albumSent,
    chatMessage,
    conversationList,
    conversationRef,
    epochQuery,
    epochState,
    expiryInput,
    expiryResult,
    mediaPage,
    mediaQuery,
    messagePage,
    mintEpochInput,
    mintResult,
    pinInput,
    pinLineInput,
    sendInput,
    threadQuery
} from './chat.schema.ts';
import type { ChatPort } from './chat.types.ts';

/** Chat: sealed conversations, their messages, files, voice notes and keys: the routes. */
export function chatRoutes(ports: { chat: ChatPort }, session: SessionGuard)
{
    return {
        /**
         * Conversations and what was said in them.
         *
         * Guarded at the feature for the same reason the social routes are: there is no
         * signed-out view of a conversation, and a route added later should be protected by
         * default rather than by remembering.
         *
         * Nothing here takes a member list or an author - the session decides who is asking, and
         * membership decides what they may see. A conversation this account is not in answers
         * exactly as one that does not exist, so an id cannot be probed for existence.
         */
        chat: feature('/chat', [session], (routes) => ({
            list: routes.get('/', { output: conversationList, query: cursorQuery }, async (context) =>
                await ports.chat.list(context.principal.userId, context.query.cursor)),

            /**
             * The devices a message in this conversation could be sealed to.
             *
             * Guarded by membership like everything else here, and answering exactly as a
             * conversation that does not exist when you are not in it - so this cannot be used to
             * enumerate somebody's devices by guessing conversation ids.
             */
            devices: routes.get('/:id/devices', { output: conversationDevices },
                (context) => ports.chat.devices(context.principal.userId, context.params.id)),

            /**
             * Every device that could have signed in this conversation, revoked ones included.
             *
             * The same membership guard, a different question. `devices` answers who a key may go
             * to and must hide a revoked device; this answers who could have signed what is on the
             * screen, and must not - or replacing a laptop would make its own past unverifiable.
             */
            signers: routes.get('/:id/signers', { output: conversationSigners },
                (context) => ports.chat.signers(context.principal.userId, context.params.id)),

            /**
             * Where the key schedule has got to, for the device this session is signed in on.
             *
             * `epoch` names an older one, which is how history is read after a rotation: those
             * messages are sealed under the epoch that was current when they were written, and this
             * device can only be handed a key for an epoch it was a recipient of.
             */
            epoch: routes.get('/:id/epoch', { output: epochState, query: epochQuery },
                (context) => ports.chat.epoch(
                    context.principal.userId,
                    context.principal.sessionId,
                    context.params.id,
                    context.query.epoch,
                    context.query.device
                )),

            /**
             * Claims the next epoch.
             *
             * Answers 200 whether or not the claim succeeded, because losing is ordinary: two
             * devices noticing one membership change at the same moment compute the same number
             * and the primary key arbitrates. The loser refetches, and usually finds the set it
             * was going to mint already minted.
             */
            mint: routes.post('/:id/epoch', { input: mintEpochInput, output: mintResult },
                (context) => ports.chat.mint(context.principal.userId, context.params.id, context.input)),

            messages: routes.get(
                '/:id/messages',
                { output: messagePage, query: threadQuery },
                (context) => ports.chat.messages(context.principal.userId, context.params.id, context.query.cursor, context.query.limit)
            ),

            send: routes.post(
                '/:id/messages',
                { input: sendInput, output: chatMessage },
                (context) => ports.chat.send(
                    context.principal.userId,
                    context.principal.sessionId,
                    context.params.id,
                    context.input
                )
            ),

            /** Two to ten photos and videos sent together as one album (MS-D46). */
            album: routes.post(
                '/:id/album',
                { input: albumInput, output: albumSent },
                (context) => ports.chat.sendAlbum(context.principal.userId, context.principal.sessionId, context.params.id, context.input)
            ),

            /** Every photo and video of an album taken away at once, as its sender or the group's staff may. */
            removeAlbum: routes.del('/:id/albums/:album', { output: ack }, async (context) =>
            {
                await ports.chat.removeAlbum(context.principal.userId, context.params.id, context.params.album);
                return { ok: true };
            }),

            /** A conversation's photos and videos, its files or its voice messages, newest first (MS-D25). */
            media: routes.get(
                '/:id/media',
                { output: mediaPage, query: mediaQuery },
                (context) => ports.chat.media(context.principal.userId, context.params.id, context.query.kind, context.query.cursor)
            ),

            /** The reader has started a voice message. Nothing is sent: the path says which. */
            played: routes.post('/:id/messages/:messageId/played', { output: ack }, async (context) =>
            {
                await ports.chat.played(context.principal.userId, context.params.id, context.params.messageId);
                return { ok: true };
            }),

            pinLine: routes.post('/:id/pins', { input: pinLineInput, output: ack }, async (context) =>
            {
                await ports.chat.pinLine(context.principal.userId, context.params.id, context.input.messageId);
                return { ok: true as const };
            }),

            unpinLine: routes.del('/:id/pins/:messageId', { output: ack }, async (context) =>
            {
                await ports.chat.unpinLine(context.principal.userId, context.params.id, context.params.messageId);
                return { ok: true as const };
            }),

            remove: routes.del('/:id/messages/:messageId', { output: ack }, async (context) =>
            {
                await ports.chat.remove(context.principal.userId, context.params.id, context.params.messageId);
                return { ok: true };
            }),

            read: routes.post('/:id/read', { output: ack }, async (context) =>
            {
                await ports.chat.markRead(context.principal.userId, context.params.id);
                return { ok: true };
            }),

            /**
             * How long a message in this room lasts.
             *
             * Anybody in the conversation may change it, because it is a property of the room. It
             * applies to what is said NEXT and cannot reach back: every message already sent carries
             * its own expiry, signed by whoever wrote it.
             */
            expiry: routes.post('/:id/expiry', { input: expiryInput, output: expiryResult }, async (context) =>
            {
                const seconds = await ports.chat.setExpiry(
                    context.principal.userId,
                    context.params.id,
                    context.input.seconds ?? null
                );

                return seconds === null ? {} : { seconds };
            }),

            pin: routes.post('/:id/pin', { input: pinInput, output: ack }, async (context) =>
            {
                await ports.chat.setPinned(context.principal.userId, context.params.id, context.input.pinned);
                return { ok: true };
            }),

            /** Opens - or finds - the direct conversation with somebody, by handle. */
            direct: routes.post('/direct', { input: conversationRef, output: conversationRef }, async (context) => ({
                id: await ports.chat.openDirect(context.principal.userId, context.input.id)
            }))
        }))
    };
}
