import { randomInt, randomUUID } from 'node:crypto';
import { NotFoundError } from '@azerothjs/http';
import type { DataSource } from 'typeorm';

import { createAiSource, endingOf, voidedOf, type MatchLoad, type MatchWalkout } from '../../api/matches/index.ts';
import { matchView, type MatchEventLog, type MatchView } from '../../api/matches/matches.contract.ts';
import type { Notice } from '../../api/notifications/notifications.contract.ts';
import { createParties, createRegistry, teamsOf } from '../../api/tables/tables.contract.ts';
import { createWorkerBrain } from '../../engines/ai/brain.ts';
import { createAiRuntime } from '../../engines/ai/runtime.ts';
import type { MatchPlay } from '../../engines/engines.schema.ts';
import type { PresenceReader, WriteListener } from '../realtime/live.ts';
import type { Bells } from './bells.ts';
import type { DomainServices } from './services.ts';

export interface GamesDeps
{
    db: DataSource;
    live?: WriteListener;
    presence?: PresenceReader;
    services: DomainServices;
    bells: Bells;

    /** Wakes the stakes' sweep when a match ends; the stakes are built after the games, which they start. */
    kick: () => void;
}

/** Matches as a player and a watcher see them, the courtesies after every move, parties, and the system players. */
export function createGames({ db, live, presence, services, bells, kick }: GamesDeps)
{
    const { social, chat, table, catalogue, match, mustTable } = services;
    const { courtesy, tell, retract } = bells;

    /**
     * The board as a client is allowed to see it.
     *
     * `turn` and `winner` become SEATS here: the engine counts players by their index in its own
     * array, and that index is meaningless to anybody outside it. `moves` is computed for this
     * viewer only and is empty unless it is their turn - a client is told what it may do, never
     * left to work it out, so an older client renders fewer options rather than an illegal one.
     */
    const asMatch = (load: MatchLoad): MatchView =>
    {
        const state = load.state;
        const turn = load.match.finishedAt === null ? match.turnOf(load.match.game, state) : null;

        /**
         * The seats come from `match_players`, not from the engine's state.
         *
         * Who is in a chair, how many turns they have missed and what the match did to their rating
         * are the DATABASE's facts - the same for every game - and reading them off the state meant
         * walking an engine's own player array to find a handle. `turn` and `winner` went the same
         * way: the engine answers the first and `matches.winner_seat` already holds the second,
         * written by the recorder from the judge's plan.
         */
        const view: MatchView = {
            id: load.match.id,
            tableId: load.match.tableId,
            game: load.match.game,
            rev: load.match.rev,
            seats: load.match.seats,
            players: match.envelope(load),
            ...(turn === null ? {} : { turn }),

            /**
             * Composed by the ENGINE, for this viewer, rather than assembled here for everybody.
             *
             * This function used to walk `state.players` and emit every seat's contents to whoever
             * asked - which is safe for ludo, where a board is face up, and is the single thing
             * that would have leaked a hokm hand or a poker hole card the day a second engine
             * landed. The seat goes in; what that seat may know comes out.
             */
            view: match.board(load.match.game, state, load.mine < 0 ? null : load.mine),

            /**
             * Absent, not -1, for somebody with no chair.
             *
             * A watcher is loaded with `mine: -1` because the internal shape needs a number, and
             * putting that on the wire would say "your seat is minus one" to a client that checks
             * whether the field is there. Absence is the answer this product gives everywhere else
             * something is not somebody's - `lastSeenAt` is missing rather than null for a viewer
             * who may not have it - and a client cannot act on a seat it was never given.
             */
            ...(load.mine < 0 ? {} : { mine: load.mine }),
            startedAt: load.match.startedAt.toISOString()
        };

        if (load.match.deadlineAt !== null)
        {
            view.remainingMs = Math.max(0, load.match.deadlineAt.getTime() - Date.now());
        }
        if (load.match.winnerSeat !== null)
        {
            view.winner = load.match.winnerSeat;
        }
        if (load.match.outcome !== null)
        {
            view.outcome = load.match.outcome;
        }
        if (voidedOf(state))
        {
            view.voided = true;
        }
        if (load.match.finishedAt !== null)
        {
            view.finishedAt = load.match.finishedAt.toISOString();
        }

        return view;
    };

    /**
     * The doorbell for a board that moved.
     *
     * A third scope, where groups and tables deliberately reuse two. The objection recorded beside
     * `ringTable` - that a third would be new vocabulary for information `chat` and `social` already
     * carry - does not hold here: a move is genuinely new, `social` fans a presence snapshot to
     * every socket on the server and could not be afforded per roll, and a `chat` nudge would hand
     * the chat store an id it would resolve as a conversation. It stays a doorbell: the frame
     * carries the match id and nothing about the move.
     */
    const shipped = (view: MatchView) => matchView.parse(view);

    const logged = (events: { rev: number; seat: number; at: Date; log: MatchEventLog['log'] }[]): MatchEventLog[] =>
        events.map((entry) => ({ rev: entry.rev, seat: entry.seat, at: entry.at.toISOString(), log: entry.log }));

    const pushMatch = async (matchId: string, before: number) =>
    {
        // Every committed action passes here, so this is where a system player learns it is to move.
        ai.moved(matchId);

        if (live === undefined)
        {
            return;
        }

        const found = await match.feed(matchId, before);

        if (found === null)
        {
            return;
        }

        const playing = found.load.match.finishedAt === null
            ? found.load.players.filter((row) => row.result === null)
            : found.load.players;

        live.gamePushed(playing.map((row) => ({
            userId: row.user_id,
            match: shipped(asMatch({ ...found.load, mine: row.seat })),
            events: logged(found.events(row.seat))
        })));

        const players = new Set(playing.map((row) => row.user_id));
        const looking = (presence?.looking?.(found.load.match.tableId) ?? []).filter((userId) => !players.has(userId));
        const viewers = await table.mayWatch(found.load.match.tableId, looking);

        if (viewers.length > 0)
        {
            live.gameWatched(viewers, shipped(asMatch({ ...found.load, mine: -1 })), logged(found.events(null)));
        }
    };

    const party = createParties({
        registry: createRegistry({
            now: () => Date.now(),

            after(ms, run)
            {
                const timer = setTimeout(run, ms);

                timer.unref();

                return () => clearTimeout(timer);
            },

            ring: (userIds) => void courtesy('party ring', async () =>
            {
                for (const userId of userIds)
                {
                    live?.selfChanged(userId, 'party');
                }
            }),

            id: randomUUID
        }),

        person: async (handle) => (await social.personByHandle(handle))?.id ?? null,

        handles: (userIds) => social.handlesOf(userIds),

        async reaches(a, b)
        {
            try
            {
                const [there, back] = await Promise.all([social.mayMessage(a, b), social.mayMessage(b, a)]);

                return there === null && back === null;
            }
            catch (error)
            {
                if (error instanceof NotFoundError)
                {
                    return false;
                }

                throw error;
            }
        },

        muted: (userId, by, game) => social.hasMuted(userId, [
            { kind: 'person', id: by },
            { kind: 'notice', id: 'invites' satisfies Notice },
            { kind: 'game', id: game }
        ]),

        teamGame: async (game) => (await catalogue.games()).games.some((row) =>
            row.id === game && row.status === 'available' && row.rules.seats.includes(4) && teamsOf(row.rules.partners, 4, true))
    });

    const startPushed = async (me: string, tableId: string) =>
    {
        const load = await match.start(me, tableId);

        await courtesy('game push', () => pushMatch(load.match.id, load.match.rev - 1));
        live?.tableChanged(tableId, await table.peopleAt(tableId));

        return load;
    };

    /**
     * Writes the line that says how a game ended, into the table's own thread.
     *
     * Outside the transaction that finished it, exactly like the group lines: the result is the fact
     * and the announcement is the courtesy, so a line that fails to write must not roll back a game
     * somebody won.
     */
    const declareResult = async (matchId: string) =>
    {
        const ending = await endingOf(db, matchId);

        if (ending === null)
        {
            return;
        }

        await chat.post(ending.conversationId, 'result', { key: ending.key, params: ending.params }, null);
        live?.chatChanged(ending.conversationId);
    };

    const finished = async (matchId: string) =>
    {
        await courtesy('result line', () => declareResult(matchId));
    };

    /**
     * Tells whoever the turn passed to, but only where nobody is watching for it.
     *
     * A `turns` table gives a player twenty-four hours, so without this the product's answer to
     * "whose go is it?" is to keep opening the page - which is not a correspondence game, it is a
     * page somebody has to remember. A `live` table gives forty-five seconds and the person is
     * already looking at the board, so a notification per turn there would be pure noise, and the
     * sweep plays the turn of anybody who walked away.
     *
     * The dedupe key is the MATCH rather than the table, because `table:<id>` is what an invite to
     * the same table already uses - and one key shared by two kinds is two different things
     * collapsing into one row that says neither.
     */
    const nudgeTurn = async (load: MatchLoad, actor: string | null) =>
    {
        const room = await table.roomOf(load.match.tableId);

        if (room === null || room.mode !== 'turns')
        {
            return;
        }

        const key = `turn:${ load.match.id }`;
        const seat = load.match.finishedAt === null ? match.turnOf(load.match.game, load.state) : null;
        const next = load.players.find((one) => one.seat === seat);

        for (const one of load.players)
        {
            if (one.user_id !== next?.user_id)
            {
                await retract(one.user_id, 'turn', key);
            }
        }

        if (next === undefined || next.user_id === actor)
        {
            return;
        }

        await tell({
            userId: next.user_id,
            kind: 'turn',
            actorId: null,
            ref: { tableId: load.match.tableId, game: load.match.game },
            dedupeKey: key
        });
    };

    const afterWalkout = async (me: string, walked: MatchWalkout) =>
    {
        await courtesy('game push', () => pushMatch(walked.matchId, walked.before));

        const load = await match.peek(walked.matchId);

        if (load !== null)
        {
            await courtesy('turn notice', () => nudgeTurn(load, me));
        }

        if (load !== null && load.match.finishedAt !== null)
        {
            await finished(walked.matchId);
            kick();
        }
    };

    const walkAway = async (me: string, tableId: string, forfeit: boolean) =>
    {
        const before = await mustTable(me, tableId);
        const people = await table.peopleAt(before.id);

        const { walked } = await table.leave(me, before.id, (tx) => match.walkOut(tx, me, before.id, forfeit));

        if (walked !== null)
        {
            await afterWalkout(me, walked);
        }

        if (before.conversation_id !== null)
        {
            live?.chatChanged(before.conversation_id, me);
        }
        live?.tableChanged(before.id, people);
    };

    const played = async (
        me: string,
        matchId: string,
        want: { play: MatchPlay | null; key: string; rev?: number }
    ): Promise<{ match: MatchView; applied: 'now' | 'already' | 'stale'; actionRev?: number; events: MatchEventLog[] }> =>
    {
        const answer = await match.act(me, matchId, want);

        if (answer.applied === 'now')
        {
            await courtesy('game push', () => pushMatch(matchId, answer.before));
            await courtesy('turn notice', () => nudgeTurn(answer.load, me));

            if (answer.load.match.finishedAt !== null)
            {
                await finished(matchId);
                live?.tableChanged(answer.load.match.tableId, await table.peopleAt(answer.load.match.tableId));
                kick();
            }
        }

        const from = answer.actionRev === undefined ? want.rev : Math.min(want.rev ?? answer.actionRev - 1, answer.actionRev - 1);
        const since = from === undefined ? null : await match.since(me, matchId, from);

        return {
            match: asMatch(since?.load ?? answer.load),
            applied: answer.applied,
            ...(answer.actionRev === undefined ? {} : { actionRev: answer.actionRev }),
            events: since === null ? [] : logged(since.events)
        };
    };

    /** System players move through `played`, the same path and the same courtesies as a person's move. */
    const ai = createAiRuntime({
        source: createAiSource(db, match.feed),
        act: async (userId, matchId, want) => (await played(userId, matchId, want)).applied,
        brain: createWorkerBrain(),
        clock: {
            now: () => Date.now(),
            after: (ms, run) =>
            {
                const timer = setTimeout(run, ms);

                timer.unref();

                return () => clearTimeout(timer);
            }
        },
        salt: randomInt(2 ** 31)
    });

    return { asMatch, logged, pushMatch, party, startPushed, finished, nudgeTurn, walkAway, played, ai };
}

export type Games = ReturnType<typeof createGames>;
