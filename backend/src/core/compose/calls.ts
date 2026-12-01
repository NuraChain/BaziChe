import { RING_SECONDS, type CallEnding } from '../../api/calls/calls.contract.ts';
import type { CallChange, CallRow } from '../../api/calls/index.ts';
import type { WriteListener } from '../realtime/live.ts';
import type { Bells } from './bells.ts';
import type { DomainServices } from './services.ts';

/** The endings in which the callee never answered: the bell says they missed it. */
const UNANSWERED: ReadonlySet<CallEnding | null> = new Set(['missed', 'cancelled', 'busy']);

export interface CallsDeps
{
    live?: WriteListener;
    services: DomainServices;
    bells: Bells;
}

/** What a call's change says once it is made, and the call work the server does by itself. */
export function createCalls({ live, services, bells }: CallsDeps)
{
    const { chat, notify, calls } = services;
    const { courtesy, tell, retract, wake } = bells;

    /**
     * When a page of the callee's first read a call that rings for them. Memory, as presence is: a
     * restart forgets it, and the callee's page reads its calls again as its socket comes back.
     */
    const rung = new Map<string, number>();

    /**
     * What a change of a call says once it is made. Everybody in it is rung, and its room lets go of
     * whoever may no longer be in it. The callee's bell says a call is ringing, says it was missed
     * under the same key when nobody answered it, and lets go of it once it was answered or declined
     * (MS-D35); a push wakes them as every notice does. And a call that ended says so in its room
     * (MS-D34), unless it failed, as the caller's line: never unread for whoever rang, and its time
     * in whole seconds as every clock here says it. The bell and the line are courtesies to a
     * change already made.
     */
    const afterCall = async (row: CallRow, change?: CallChange, by: string | null = null) =>
    {
        live?.callChanged(row.id, row.people.map((one) => one.id));

        if (row.kind === 'group')
        {
            await afterVoiceChat(row, change?.started === true, by);
            return;
        }

        const caller = row.people.find((one) => one.id === row.startedBy);
        const callee = row.people.find((one) => one.id !== row.startedBy);

        if (caller === undefined || callee === undefined)
        {
            return;
        }

        const about = { actorId: caller.id, ref: { conversationId: row.room }, dedupeKey: `call:${ row.id }` };

        if (row.state === 'ringing')
        {
            await courtesy('call notice', () => tell({ userId: callee.id, kind: 'call', ...about }));
            return;
        }

        await courtesy('call notice', () => (row.state === 'ended' && UNANSWERED.has(row.ending)
            ? tell({ userId: callee.id, kind: 'call-missed', ...about })
            : retract(callee.id, 'call', about.dedupeKey)));

        if (row.state === 'ended' && row.ending !== null && row.ending !== 'failed')
        {
            const seconds = row.answeredAt === null || row.endedAt === null
                ? undefined
                : String(Math.max(0, Math.floor((row.endedAt.getTime() - row.answeredAt.getTime()) / 1000)));

            await courtesy('call line', async () =>
            {
                await chat.post(row.room, 'system', { key: 'chat.line.call', params: { who: caller.handle, ending: row.ending, ...(seconds === undefined ? {} : { seconds }) } }, caller.id);
                live?.chatChanged(row.room);
            });
        }
    };

    /**
     * What a change of a group's voice chat says once it is made. Everybody in its conversation reads
     * it again, so the head shows who is in it. Begun, the room says who began it and every member
     * is told (MS-D35), a push waking whoever asked; ended, the room says how long it ran, and the
     * bell lets go of it, since there is nothing left to join (MS-D34). Each a courtesy to a change
     * already made.
     */
    const afterVoiceChat = async (row: CallRow, started: boolean, by: string | null) =>
    {
        live?.voiceChatChanged(row.room);

        const dedupeKey = `call:${ row.id }`;
        const starter = row.people.find((one) => one.id === row.startedBy);

        if (started && starter !== undefined)
        {
            await courtesy('voice chat line', async () =>
            {
                await chat.post(row.room, 'system', { key: 'chat.line.voice.started', params: { who: starter.handle } }, starter.id);
                live?.chatChanged(row.room);
            });

            await courtesy('voice chat notice', async () =>
            {
                for (const userId of await notify.tellAll(await chat.recipients(row.room), {
                    kind: 'group-call',
                    callId: row.id,
                    actorId: starter.id,
                    ref: { conversationId: row.room },
                    dedupeKey
                }))
                {
                    live?.selfChanged(userId, 'notifications');
                    wake(userId);
                }
            });
            return;
        }

        if (row.state !== 'ended')
        {
            return;
        }

        const seconds = row.answeredAt === null || row.endedAt === null
            ? 0
            : Math.max(0, Math.floor((row.endedAt.getTime() - row.answeredAt.getTime()) / 1000));

        await courtesy('voice chat line', async () =>
        {
            await chat.post(row.room, 'system', { key: 'chat.line.voice.ended', params: { seconds: String(seconds) } }, by);
            live?.chatChanged(row.room);
        });

        await courtesy('voice chat notice', async () =>
        {
            for (const userId of await notify.retractAll('group-call', dedupeKey))
            {
                live?.selfChanged(userId, 'notifications');
            }
        });
    };

    /** Ends somebody's calls with anybody they may no longer call: after an unfriend, a block or a suspension. */
    const recall = (userId: string) => courtesy('call revalidate', async () =>
    {
        for (const row of await calls.revalidate(userId))
        {
            await afterCall(row);
        }
    });

    /** Rings nobody answered, and live calls one side left, ended; and the rings it remembers that are long over, forgotten. */
    const sweepCalls = async () =>
    {
        const { missed, ended } = await calls.sweep();

        for (const row of [...missed, ...ended])
        {
            await afterCall(row);
        }

        for (const [callId, at] of rung)
        {
            if (Date.now() - at > 2 * RING_SECONDS * 1000)
            {
                rung.delete(callId);
            }
        }

        return { missed: missed.length, ended: ended.length };
    };

    /** Somebody came into a call's room or went out of it, as the hub saw it. */
    const callMoved = async (userId: string, room: string, here: boolean) =>
    {
        const voiceChat = await calls.moved(userId, room, here);

        if (voiceChat !== null)
        {
            live?.voiceChatChanged(voiceChat);
        }
    };

    return { rung, afterCall, recall, sweepCalls, callMoved };
}
