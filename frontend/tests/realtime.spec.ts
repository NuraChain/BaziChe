import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

import { FRAME_FLOORS, type ServerFrame } from '../../backend/src/contract.ts';
import { manualClock, type ManualClock } from '../src/shared/lib/clock.ts';
import { resetRuntime, setRuntime } from '../src/shared/lib/runtime.ts';
import {
    BACKOFF_MS,
    CHECK_FLOOR_MS,
    FLOOR_MARGIN_MS,
    NUDGE_WINDOW_MS,
    PROBE_GRACE_MS,
    STEADY_MS,
    useRealtime
} from '../src/shared/api/realtime.store.ts';
import { socket } from './fake-realtime.ts';

/** Longer than anybody leaves a tab, since a hidden tab now keeps its socket however long. */
const HOURS = 3 * 60 * 60_000;

let clock: ManualClock;
let visibility: DocumentVisibilityState = 'visible';

const original = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');

beforeEach(() =>
{
    resetRuntime();
    clock = manualClock(1_000_000);
    setRuntime({ clock, seed: 3 });

    visibility = 'visible';
    Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => visibility
    });

    socket.reset();
    useRealtime().reset();
});

afterEach(() =>
{
    useRealtime().reset();
    if (original !== undefined)
    {
        Object.defineProperty(Document.prototype, 'visibilityState', original);
    }
    resetRuntime();
});

const hide = () =>
{
    visibility = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
};

const show = () =>
{
    visibility = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
};

describe('the realtime store', () =>
{
    it('opens exactly one socket and reports the handshake as it happens', () =>
    {
        const live = useRealtime();

        expect(live.status()).toBe('idle');

        live.start();
        expect(socket.opens).toBe(1);
        expect(live.status()).toBe('connecting');

        socket.accept();
        expect(live.status()).toBe('connected');
        expect(live.interrupted()).toBe(false);
    });

    it('backs off along the schedule it publishes, one rung per consecutive failure', () =>
    {
        expect(BACKOFF_MS).toEqual([1000, 2000, 4000, 8000, 15000]);

        const live = useRealtime();
        live.start();
        socket.accept();
        socket.drop();

        for (const base of BACKOFF_MS)
        {
            const before = socket.opens;

            // The jitter is +/-10% of the rung, so the window either side of it is unambiguous
            // without the test having to recompute the seeded draw.
            clock.advance(base * 0.89);
            expect(socket.opens).toBe(before);

            clock.advance(base * 0.22);
            expect(socket.opens).toBe(before + 1);

            socket.drop();
        }

        // The last rung repeats rather than growing without bound.
        const before = socket.opens;
        clock.advance(15_000 * 0.89);
        expect(socket.opens).toBe(before);
        clock.advance(15_000 * 0.22);
        expect(socket.opens).toBe(before + 1);
    });

    it('resets the backoff only after a connection has held, not merely opened', () =>
    {
        const live = useRealtime();
        live.start();

        socket.accept();
        socket.drop();
        clock.advance(BACKOFF_MS[0] * 1.11);
        socket.drop();
        clock.advance(BACKOFF_MS[1] * 1.11);
        expect(socket.opens).toBe(3);

        socket.accept();
        clock.advance(STEADY_MS);
        socket.drop();

        const before = socket.opens;
        clock.advance(BACKOFF_MS[0] * 0.89);
        expect(socket.opens).toBe(before);
        clock.advance(BACKOFF_MS[0] * 0.22);
        expect(socket.opens).toBe(before + 1);
    });

    it('does not reset the backoff for a connection that opens and dies immediately', () =>
    {
        const live = useRealtime();
        live.start();

        socket.accept();
        socket.drop();
        clock.advance(BACKOFF_MS[0] * 1.11);

        socket.accept();
        clock.advance(STEADY_MS - 1);
        socket.drop();

        const before = socket.opens;
        clock.advance(BACKOFF_MS[1] * 0.89);
        expect(socket.opens).toBe(before);
        clock.advance(BACKOFF_MS[1] * 0.22);
        expect(socket.opens).toBe(before + 1);
    });

    for (const code of [4400, 4401, 4429])
    {
        it('never retries after ' + String(code), () =>
        {
            const live = useRealtime();
            live.start();
            socket.accept();

            socket.drop(code);

            clock.advance(10 * 60_000);
            expect(socket.opens).toBe(1);
            expect(live.status()).toBe('down');
            expect(clock.pending()).toBe(0);
        });
    }

    it('reconnects a socket that drops while the tab is hidden, without waiting to be looked at', () =>
    {
        const live = useRealtime();
        live.start();
        socket.accept();

        hide();
        expect(socket.opens).toBe(1);

        socket.drop();
        clock.advance(BACKOFF_MS[0] * 1.2);

        expect(socket.opens, 'a hidden tab stayed hung up').toBe(2);
        expect(live.status()).toBe('connecting');
    });

    /**
     * Somebody who switched to another tab or app is still in Baziche, and is still told when it is
     * their turn or a friend writes: the socket stays however long the tab is hidden.
     */
    it('keeps the socket however long the tab is hidden, held or not', () =>
    {
        const live = useRealtime();
        live.start();
        socket.accept();

        hide();
        clock.advance(HOURS);
        expect(socket.closed.length, 'a hidden tab lost its socket').toBe(0);
        expect(live.status()).toBe('connected');

        const release = live.hold();
        clock.advance(HOURS);
        release();
        release();
        clock.advance(HOURS);
        expect(socket.closed.length, 'letting go of a hold let go of the socket').toBe(0);

        show();
        expect(socket.opens, 'coming back opened a second socket').toBe(1);
    });

    it('does not let a release from before a reset undo a hold taken since', () =>
    {
        const live = useRealtime();
        live.start();
        socket.accept();

        const stale = live.hold();

        live.reset();
        socket.reset();
        live.start();
        socket.accept();

        live.hold();
        stale();
        hide();
        clock.advance(HOURS);

        expect(socket.closed.length, 'a hold was let go by a release that belonged to the connection before it').toBe(0);
    });

    it('lets go of whoever listened for a game, or for a game being watched, when it is reset', () =>
    {
        const live = useRealtime();
        const heard: string[] = [];

        live.onGame(() => heard.push('game'));
        live.onWatch(() => heard.push('watch'));

        live.reset();
        socket.reset();
        live.start();
        socket.accept();
        socket.deliver({ v: 1, t: 'game', n: 2 } as unknown as ServerFrame);
        socket.deliver({ v: 1, t: 'watch', n: 3 } as unknown as ServerFrame);

        expect(heard, 'a listener from before the reset heard a frame after it').toEqual([]);
    });

    it('reconnects a held socket that drops while the tab is hidden, rather than waiting to be looked at', () =>
    {
        const live = useRealtime();
        live.start();
        socket.accept();

        live.hold();
        hide();
        socket.drop();
        clock.advance(BACKOFF_MS[0] * 1.2);

        expect(socket.opens, 'a call in a background tab stayed hung up').toBe(2);
    });

    it('rings every doorbell once when it first stands up, because every store read before it was listening', () =>
    {
        const live = useRealtime();
        const heard: string[] = [];
        live.onNudge((scope, id) => heard.push(`${ scope }:${ id ?? '' }`));
        live.start();

        clock.advance(NUDGE_WINDOW_MS);
        expect(heard, 'nothing rings while the socket is still connecting').toEqual([]);

        socket.accept();
        clock.advance(NUDGE_WINDOW_MS);

        expect(heard.sort()).toEqual(['call:', 'chat:', 'game:', 'me:', 'social:', 'table:']);
    });

    it('rings every doorbell once when it stands up again after a drop in a hidden tab, so nothing missed while away stays missed', () =>
    {
        const live = useRealtime();
        const heard: string[] = [];
        live.onNudge((scope, id) => heard.push(`${ scope }:${ id ?? '' }`));
        live.start();
        socket.accept();
        clock.advance(NUDGE_WINDOW_MS);
        heard.length = 0;

        hide();
        socket.drop();
        clock.advance(BACKOFF_MS[0] * 1.2);
        show();
        socket.accept();
        clock.advance(NUDGE_WINDOW_MS);

        expect(heard.sort()).toEqual(['call:', 'chat:', 'game:', 'me:', 'social:', 'table:']);
    });

    it('asks its socket for an answer the moment the tab is shown again, and opens a new one when none comes', () =>
    {
        const live = useRealtime();
        live.start();
        socket.accept();

        hide();
        clock.advance(5000);
        socket.deaf = true;
        show();

        expect(socket.pings, 'a socket that may have died while the tab was away was trusted').toBe(1);

        clock.advance(PROBE_GRACE_MS - 1);
        expect(socket.opens).toBe(1);

        clock.advance(2);
        expect(socket.closed).toEqual([1000]);
        expect(socket.opens).toBe(2);
    });

    it('keeps a socket that answers when the tab is shown again', () =>
    {
        const live = useRealtime();
        live.start();
        socket.accept();

        hide();
        clock.advance(5000);
        show();
        clock.advance(PROBE_GRACE_MS * 3);

        expect(socket.pings).toBe(1);
        expect(socket.closed).toEqual([]);
        expect(socket.opens).toBe(1);
    });

    it('asks its socket for an answer when the network comes back, and opens a new one when none comes', () =>
    {
        const live = useRealtime();
        live.start();
        socket.accept();
        socket.deaf = true;

        window.dispatchEvent(new Event('online'));

        expect(socket.pings).toBe(1);

        clock.advance(PROBE_GRACE_MS + 1);

        expect(socket.closed).toEqual([1000]);
        expect(socket.opens).toBe(2);
    });

    it('treats two online events as one reconnection', () =>
    {
        const live = useRealtime();
        live.start();
        socket.accept();
        clock.advance(NUDGE_WINDOW_MS);
        socket.drop();

        window.dispatchEvent(new Event('online'));
        window.dispatchEvent(new Event('online'));

        expect(socket.opens).toBe(2);
        expect(clock.pending()).toBe(0);
    });

    it('lets a simulated drop cancel the retry that was already pending', () =>
    {
        const live = useRealtime();
        live.start();
        socket.accept();
        socket.drop();

        live.simulateDrop(10_000);
        expect(live.status()).toBe('down');

        // The 1s retry from the real drop would have fired here if it had survived.
        clock.advance(BACKOFF_MS[0] * 1.11);
        expect(socket.opens).toBe(1);

        clock.advance(10_000 - (BACKOFF_MS[0] * 1.11));
        expect(socket.opens).toBe(1);

        clock.advance(BACKOFF_MS[0] * 1.11);
        expect(socket.opens).toBe(2);
    });

    it('will not let an online event walk through a simulated drop', () =>
    {
        const live = useRealtime();
        live.start();
        socket.accept();

        live.simulateDrop(10_000);
        window.dispatchEvent(new Event('online'));

        expect(socket.opens).toBe(1);
    });

    it('says nothing about a socket that was never up', () =>
    {
        const live = useRealtime();
        live.start();

        socket.drop();
        expect(live.status()).toBe('down');
        expect(live.interrupted()).toBe(false);

        clock.advance(BACKOFF_MS[0] * 1.11);
        socket.drop();
        expect(live.interrupted()).toBe(false);

        clock.advance(BACKOFF_MS[1] * 1.11);
        socket.accept();
        socket.drop();
        expect(live.interrupted()).toBe(true);
    });
});

describe('what the socket is asked to say, kept to what the server takes', () =>
{
    const presenceSent = () => socket.sent.filter((frame) => frame.t === 'presence');

    it('says where the reader is no more often than the server takes it, and says the last of it', () =>
    {
        const live = useRealtime();

        live.start();
        socket.accept();
        clock.advance(10_000);
        socket.sent.length = 0;

        for (let step = 0; step < 12; step += 1)
        {
            hide();
            clock.advance(100);
            show();
            clock.advance(100);
        }

        expect(presenceSent().length, 'every flick of the tab was sent, past the floor the gateway closes a socket for').toBeLessThanOrEqual(2);

        clock.advance(FRAME_FLOORS.presence + FLOOR_MARGIN_MS);

        expect(presenceSent().length).toBeLessThanOrEqual(3);
        expect(presenceSent().at(-1), 'the last thing said is not where the reader is').toEqual({ t: 'presence', state: 'online' });

        clock.advance(FRAME_FLOORS.presence * 10);
        expect(presenceSent().length).toBeLessThanOrEqual(3);
    });

    it('says the last of what it was asked while it waited, not the first', () =>
    {
        const live = useRealtime();

        live.start();
        socket.accept();
        clock.advance(10_000);
        socket.sent.length = 0;

        live.setState('away');
        clock.advance(100);
        live.setState('online');
        clock.advance(100);
        live.setState('away');

        expect(presenceSent()).toEqual([{ t: 'presence', state: 'away' }]);

        clock.advance(FRAME_FLOORS.presence + FLOOR_MARGIN_MS);

        expect(presenceSent(), 'what was held back was the first thing asked, not the last').toEqual([
            { t: 'presence', state: 'away' },
            { t: 'presence', state: 'away' }
        ]);
    });

    it('never sends two of a kind closer together than the gateway allows', () =>
    {
        const live = useRealtime();

        live.start();
        socket.accept();
        clock.advance(10_000);
        socket.sent.length = 0;

        const at: Record<string, number[]> = {};
        const sent = socket.sent;

        socket.sent = new Proxy(sent, {
            get(target, key, receiver)
            {
                if (key === 'push')
                {
                    return (...frames: typeof sent) =>
                    {
                        for (const frame of frames)
                        {
                            (at[frame.t] ??= []).push(clock.now());
                        }

                        return target.push(...frames);
                    };
                }

                return Reflect.get(target, key, receiver);
            }
        });

        for (let step = 0; step < 40; step += 1)
        {
            live.sync();
            live.setState(step % 2 === 0 ? 'away' : 'online');
            live.startTyping(`c-${ step % 3 }`);
            clock.advance(250);
        }

        clock.advance(10_000);
        socket.sent = sent;

        for (const [kind, times] of Object.entries(at))
        {
            const gaps = times.slice(1).map((time, index) => time - times[index]);

            expect(Math.min(...gaps, Number.POSITIVE_INFINITY), `two ${ kind } frames went out closer than the gateway's floor`).toBeGreaterThanOrEqual(FRAME_FLOORS[kind]);
        }
    });

    it('checks a socket no more than once in two seconds, however often it is asked', () =>
    {
        const live = useRealtime();

        live.start();
        socket.accept();
        clock.advance(10_000);

        const before = socket.pings;

        for (let step = 0; step < 10; step += 1)
        {
            live.check();
            clock.advance(100);
        }

        expect(socket.pings - before, 'a ping went out for every check, past the budget the gateway closes a socket for').toBe(1);

        clock.advance(CHECK_FLOOR_MS);
        live.check();

        expect(socket.pings - before).toBe(2);
    });
});

describe('what arrives on the socket', () =>
{
    it('collapses a burst of deltas about one thing into a single refetch', () =>
    {
        const live = useRealtime();
        const heard = vi.fn();

        live.start();
        socket.accept();
        clock.advance(NUDGE_WINDOW_MS);
        live.onNudge(heard);

        socket.deliver({ v: 1, t: 'nudge', n: 1, scope: 'chat', id: 'c-1', at: 0 });
        socket.deliver({ v: 1, t: 'nudge', n: 2, scope: 'chat', id: 'c-1', at: 0 });
        socket.deliver({ v: 1, t: 'nudge', n: 3, scope: 'chat', id: 'c-1', at: 0 });

        clock.advance(NUDGE_WINDOW_MS);
        expect(heard).toHaveBeenCalledTimes(1);
        expect(heard).toHaveBeenCalledWith('chat', 'c-1');
    });

    it('hears a doorbell after a quiet window at once, and the ones inside the window after it once more at its end', () =>
    {
        const live = useRealtime();
        const heard = vi.fn();

        live.start();
        socket.accept();
        clock.advance(NUDGE_WINDOW_MS * 4);
        live.onNudge(heard);

        socket.deliver({ v: 1, t: 'nudge', n: 1, scope: 'table', id: 't-1', at: 0 });
        clock.advance(0);
        expect(heard, 'a doorbell after a quiet window waited for the window').toHaveBeenCalledTimes(1);

        clock.advance(10);
        socket.deliver({ v: 1, t: 'nudge', n: 2, scope: 'table', id: 't-1', at: 0 });
        socket.deliver({ v: 1, t: 'nudge', n: 3, scope: 'table', id: 't-1', at: 0 });
        clock.advance(NUDGE_WINDOW_MS - 11);
        expect(heard, 'a doorbell inside the window was heard before the window ended').toHaveBeenCalledTimes(1);

        clock.advance(1);
        expect(heard, 'the doorbells inside the window were not heard at its end, once').toHaveBeenCalledTimes(2);

        clock.advance(NUDGE_WINDOW_MS * 4);
        expect(heard).toHaveBeenCalledTimes(2);
    });

    it('keeps deltas about different things apart inside the same window', () =>
    {
        const live = useRealtime();
        const heard = vi.fn();

        live.start();
        socket.accept();
        clock.advance(NUDGE_WINDOW_MS);
        live.onNudge(heard);

        socket.deliver({ v: 1, t: 'nudge', n: 1, scope: 'chat', id: 'c-1', at: 0 });
        socket.deliver({ v: 1, t: 'nudge', n: 2, scope: 'chat', id: 'c-2', at: 0 });
        socket.deliver({ v: 1, t: 'nudge', n: 3, scope: 'social', at: 0 });

        clock.advance(NUDGE_WINDOW_MS);
        expect(heard).toHaveBeenCalledTimes(3);
        expect(heard).toHaveBeenCalledWith('social', undefined);
    });

    it('stops listening once the caller unsubscribes', () =>
    {
        const live = useRealtime();
        const heard = vi.fn();
        const stop = live.onNudge(heard);

        live.start();
        socket.accept();
        stop();

        socket.deliver({ v: 1, t: 'nudge', n: 1, scope: 'social', at: 0 });
        clock.advance(NUDGE_WINDOW_MS);
        expect(heard).not.toHaveBeenCalled();
    });

    it('replaces presence on a snapshot and merges it on a delta', () =>
    {
        const live = useRealtime();
        live.start();
        socket.accept();

        socket.deliver({
            v: 1,
            t: 'presence',
            n: 1,
            full: true,
            people: [
                { who: 'alex', state: 'online', since: 10 },
                { who: 'sara.k', state: 'away', since: 20 }
            ]
        });

        expect(live.presence()).toEqual([
            { who: 'alex', state: 'online', since: 10 },
            { who: 'sara.k', state: 'away', since: 20 }
        ]);

        socket.deliver({
            v: 1,
            t: 'presence',
            n: 2,
            full: false,
            people: [{ who: 'sara.k', state: 'online', since: 30 }]
        });

        expect(live.presence()).toEqual([
            { who: 'alex', state: 'online', since: 10 },
            { who: 'sara.k', state: 'online', since: 30 }
        ]);
    });

    it('forgets presence the instant the socket goes, rather than showing a stale room', () =>
    {
        const live = useRealtime();
        live.start();
        socket.accept();

        socket.deliver({
            v: 1,
            t: 'presence',
            n: 1,
            full: true,
            people: [{ who: 'alex', state: 'online', since: 10 }]
        });

        socket.drop();
        expect(live.presence()).toBeNull();
    });

    it('hands a typing notice to every listener, and keeps no slot of its own', () =>
    {
        const live = useRealtime();
        const heard = vi.fn();
        const stop = live.onTyping(heard);

        live.start();
        socket.accept();

        socket.deliver({ v: 1, t: 'typing', n: 1, who: 'sara.k', id: 'c-1' });
        socket.deliver({ v: 1, t: 'typing', n: 2, who: 'reza.t', id: 'c-2' });

        // Two people typing in two rooms are two facts. A single signal would have kept one.
        expect(heard).toHaveBeenCalledTimes(2);
        expect(heard).toHaveBeenNthCalledWith(1, 'sara.k', 'c-1');
        expect(heard).toHaveBeenNthCalledWith(2, 'reza.t', 'c-2');

        stop();
        socket.deliver({ v: 1, t: 'typing', n: 3, who: 'mina', id: 'c-1' });
        expect(heard).toHaveBeenCalledTimes(2);
    });

    it('ignores a frame it has no use for rather than treating it as a fault', () =>
    {
        const live = useRealtime();
        live.start();
        socket.accept();

        socket.deliver({ v: 1, t: 'hello', n: 1, rt: 'nura-rt/v1', self: 'alex', at: 0 });

        expect(live.presence()).toBeNull();
        expect(live.status()).toBe('connected');
    });
});

describe('what the client sends', () =>
{
    it('writes each intent as one frame', () =>
    {
        const live = useRealtime();
        live.start();
        socket.accept();

        live.sync();
        live.setState('away');
        live.startTyping('c-1');

        expect(socket.sent).toEqual([
            { t: 'sync' },
            { t: 'presence', state: 'away' },
            { t: 'typing', id: 'c-1' }
        ]);
    });

    it('drops a send on the floor while there is no socket to put it on', () =>
    {
        const live = useRealtime();
        live.start();
        socket.accept();
        socket.drop();

        live.sync();
        expect(socket.sent).toEqual([]);
    });
});

describe('teardown', () =>
{
    it('says goodbye cleanly and leaves no timer behind', () =>
    {
        const live = useRealtime();
        const heard = vi.fn();
        live.onNudge(heard);

        live.start();
        socket.accept();
        socket.deliver({ v: 1, t: 'nudge', n: 1, scope: 'chat', id: 'c-1', at: 0 });

        live.stop();

        expect(socket.closed).toEqual([1000]);
        expect(clock.pending()).toBe(0);
        expect(live.status()).toBe('idle');
        expect(live.presence()).toBeNull();

        clock.advance(60_000);
        expect(heard).not.toHaveBeenCalled();
        expect(socket.opens).toBe(1);
    });

    it('returns a stop from start, so the shell can hold one function', () =>
    {
        const live = useRealtime();
        const stop = live.start();
        socket.accept();

        stop();

        expect(live.status()).toBe('idle');
        expect(socket.closed).toEqual([1000]);
    });

    it('stops reacting to the environment once it is stopped', () =>
    {
        const live = useRealtime();
        live.start();
        socket.accept();
        live.stop();

        window.dispatchEvent(new Event('online'));
        show();

        expect(socket.opens).toBe(1);
    });
});
