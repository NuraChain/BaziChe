import { NotFoundError } from '@azerothjs/http';
import type { WriteListener } from '../../core/realtime/live.ts';
import { mayIn } from '../groups/groups.contract.ts';
import { callRefusal, type CallChange, type CallRow, type createCallService } from './calls.service.ts';
import type { CallPort, CallView } from './calls.types.ts';

/** What createCallPort is given by the composition root. */
export interface CallPortDeps
{
    calls: ReturnType<typeof createCallService>;
    rung: Map<string, number>;
    live?: WriteListener;
    afterCall: (row: CallRow, change?: CallChange, by?: string | null) => Promise<void>;
}

/** Calls: ringing people, answering, and voice chats in groups: the port the routes call. */
export function createCallPort({ calls, rung, live, afterCall }: CallPortDeps): CallPort
{
    /** Who is in a group's voice chat with their place in the group, and whether the reader may run it. */
    const voiceChatOf = (me: string, row: CallRow) =>
    {
        const self = row.people.find((one) => one.id === me);

        return {
            people: row.people.filter((one) => !one.gone).map((one) => ({
                who: one.handle,
                held: one.held,
                hand: one.hand,
                here: one.here,
                ...(one.role === null ? {} : { role: one.role })
            })),
            may: { calls: self !== undefined && row.switches !== null && mayIn({ role: self.role, rights: self.rights }, row.switches, 'calls') }
        };
    };

    const asCall = (me: string, row: CallRow): CallView =>
    {
        const person = row.people.find((one) => one.id !== me);

        return {
            id: row.id,
            room: row.room,
            kind: row.kind,
            state: row.state,
            ...(row.ending === null ? {} : { ending: row.ending }),
            out: row.startedBy === me,
            ...(row.kind === 'direct' && person !== undefined ? { person: person.handle } : {}),
            ...(row.kind === 'group' ? voiceChatOf(me, row) : {}),
            rung: row.state === 'ringing' && rung.has(row.id),
            ...(row.state === 'ringing' ? { remainingMs: row.remainingMs } : {}),
            at: row.at.toISOString(),
            ...(row.answeredAt === null ? {} : { answeredAt: row.answeredAt.toISOString() }),
            ...(row.endedAt === null ? {} : { endedAt: row.endedAt.toISOString() })
        };
    };

    /** A call read by somebody in it: read by its callee as it rings, the caller is told it rings for them. */
    const callRead = (me: string, row: CallRow) =>
    {
        if (row.state === 'ringing' && row.startedBy !== null && row.startedBy !== me && !rung.has(row.id))
        {
            rung.set(row.id, Date.now());
            live?.selfChanged(row.startedBy, 'calls');
        }

        return asCall(me, row);
    };

    const callAnswer = async (me: string, change: CallChange) =>
    {
        const [row] = await calls.loaded([change.id]);

        if (row === undefined)
        {
            throw callRefusal('call-missing');
        }

        if (change.changed)
        {
            await afterCall(row, change, me);
        }

        return asCall(me, row);
    };

    return {
        state: async (me) => ({ calls: (await calls.mine(me)).map((row) => callRead(me, row)) }),

        async view(me, callId)
        {
            const row = await calls.one(me, callId);

            if (row === null)
            {
                throw callRefusal('call-missing');
            }

            return callRead(me, row);
        },

        ring: async (me, room) => await callAnswer(me, await calls.ring(me, room)),
        join: async (me, callId) => await callAnswer(me, await calls.join(me, callId)),
        accept: async (me, callId) => await callAnswer(me, await calls.accept(me, callId)),
        decline: async (me, callId) => await callAnswer(me, await calls.decline(me, callId)),
        hangUp: async (me, callId) => await callAnswer(me, await calls.hangUp(me, callId)),
        end: async (me, callId) => await callAnswer(me, await calls.end(me, callId)),
        hand: async (me, callId, up) => await callAnswer(me, await calls.hand(me, callId, up)),
        hold: async (me, callId, handle, held) => await callAnswer(me, await calls.hold(me, callId, handle, held)),
        holdAll: async (me, callId) => await callAnswer(me, await calls.holdAll(me, callId)),
        remove: async (me, callId, handle) => await callAnswer(me, await calls.remove(me, callId, handle)),

        async room(me, room)
        {
            const found = await calls.ofRoom(me, room);

            if (found === null)
            {
                throw new NotFoundError('No conversation with that id.');
            }

            return found.call === null ? {} : { call: found.call };
        },

        async history(me, cursor)
        {
            const page = await calls.history(me, cursor);

            return {
                calls: page.rows.map((row) => ({
                    id: row.id,
                    room: row.room,
                    kind: row.kind,
                    ...(row.with === null ? {} : { with: row.with }),
                    ...(row.group === null ? {} : { group: row.group }),
                    out: row.out,
                    ending: row.ending,
                    at: row.at.toISOString(),
                    seconds: row.seconds
                })),
                ...(page.cursor === undefined ? {} : { cursor: page.cursor })
            };
        }
    };
}
