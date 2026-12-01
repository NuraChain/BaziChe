import { feature } from '@azerothjs/http/api';
import type { SessionGuard } from '../../core/http/auth.ts';
import { cursorQuery } from '../../core/lib/wire.ts';
import {
    callHandInput,
    callHistory,
    callHoldInput,
    callInput,
    callPersonInput,
    callView,
    callsState,
    voiceChatState
} from './calls.schema.ts';
import type { CallPort } from './calls.types.ts';

/** Calls: ringing people, answering, and voice chats in groups: the routes. */
export function callsRoutes(ports: { calls: CallPort }, session: SessionGuard)
{
    return {
        /**
         * Calls. A ring names the conversation it is in; every other verb names the call, and each
         * answers the call as the reader now stands in it, so a verb asked twice answers the same.
         */
        calls: feature('/calls', [session], (routes) => ({
            state: routes.get('/', { output: callsState }, (context) => ports.calls.state(context.principal.userId)),

            /** The reader's calls that have ended, for the Calls tab, newest first and thirty a page. */
            history: routes.get('/history', { query: cursorQuery, output: callHistory },
                (context) => ports.calls.history(context.principal.userId, context.query.cursor ?? null)),

            view: routes.get('/:id', { output: callView }, (context) => ports.calls.view(context.principal.userId, context.params.id)),

            ring: routes.post('/', { input: callInput, output: callView },
                (context) => ports.calls.ring(context.principal.userId, context.input.room)),

            /** The voice chat running in a group's room, for its head; a room the reader is not in is a page that is not there. */
            room: routes.get('/room/:room', { output: voiceChatState },
                (context) => ports.calls.room(context.principal.userId, context.params.room)),

            join: routes.post('/:id/join', { output: callView },
                (context) => ports.calls.join(context.principal.userId, context.params.id)),

            accept: routes.post('/:id/accept', { output: callView },
                (context) => ports.calls.accept(context.principal.userId, context.params.id)),

            decline: routes.post('/:id/decline', { output: callView },
                (context) => ports.calls.decline(context.principal.userId, context.params.id)),

            hangUp: routes.post('/:id/hang-up', { output: callView },
                (context) => ports.calls.hangUp(context.principal.userId, context.params.id)),

            end: routes.post('/:id/end', { output: callView },
                (context) => ports.calls.end(context.principal.userId, context.params.id)),

            hand: routes.post('/:id/hand', { input: callHandInput, output: callView },
                (context) => ports.calls.hand(context.principal.userId, context.params.id, context.input.up)),

            hold: routes.post('/:id/hold', { input: callHoldInput, output: callView },
                (context) => ports.calls.hold(context.principal.userId, context.params.id, context.input.id, context.input.held)),

            holdAll: routes.post('/:id/hold-all', { output: callView },
                (context) => ports.calls.holdAll(context.principal.userId, context.params.id)),

            remove: routes.post('/:id/remove', { input: callPersonInput, output: callView },
                (context) => ports.calls.remove(context.principal.userId, context.params.id, context.input.id))
        }))
    };
}
