import type { Infer } from '@azerothjs/schema';
import { matchView, matchEvent, matchWatch, matchProof, watchableTables } from './matches.schema.ts';
import type { MatchPlay } from '../../engines/engines.schema.ts';
import type { LeaderboardWindow, Leaderboard } from '../games/games.contract.ts';
import type { MatchHistory, PersonRecord, AchievementLadder } from '../profile/profile.contract.ts';

export type MatchView = Infer<typeof matchView>;

export type MatchEvent = Infer<typeof matchEvent>;

export type MatchWatch = Infer<typeof matchWatch>;

export type MatchProof = Infer<typeof matchProof>;

export type WatchableTables = Infer<typeof watchableTables>;

/**
 * A game in progress.
 *
 * The verbs a player has never name a destination: a move names a
 * token, the server computes where it lands from the die it drew itself, and there is no field
 * anywhere on the way in that carries a dice value. Everything else here is a read.
 *
 * `view` and `since` answer null for somebody who is not playing this game, which the route turns
 * into the same 404 a game that never existed gets - a match belonging to other people is not
 * refused differently from one that is not there.
 */
export type Applied = 'now' | 'already' | 'stale';

export type MatchEventLog = Infer<typeof matchEvent>;

export interface MatchPort
{
    view(me: string, matchId: string): Promise<MatchView | null>;

    /** Everything after `rev`, for a client that missed a doorbell. */
    since(me: string, matchId: string, rev: number): Promise<{ match: MatchView; events: MatchEventLog[] } | null>;

    /** Deals the board. Refuses a table with an empty chair or anybody not ready. */
    start(me: string, tableId: string): Promise<MatchView>;

    /**
     * One route for every game's verbs, because the authorisation, the idempotency key and the
     * revision check are identical whatever is being asked for.
     *
     * `/roll` and `/move` were ludo's, and three more games would have been nine more routes over
     * one body of shared work. The play is a per-game shape declared in its engine's `<game>.schema.ts`, and the
     * engine is what reads it - a play addressed to a game this server does not run, or one that
     * does not add up, is refused the same way, because both mean the same to whoever sent it.
     */
    play(me: string, matchId: string, input: { key: string; rev: number; play: MatchPlay }): Promise<{ match: MatchView; applied: Applied; actionRev?: number; events: MatchEventLog[] }>;

    /** Gives up. A decision, so a real loss. */
    resign(me: string, matchId: string, input: { key: string; rev?: number }): Promise<{ match: MatchView; applied: Applied; actionRev?: number; events: MatchEventLog[] }>;

    /**
     * This reader's finished games, newest first, by keyset.
     *
     * Deliberately only their OWN. A profile shows somebody's record - what they have played and
     * won in aggregate - because that is what a profile has always shown; a list of every game
     * somebody sat at, with who else was there and when, is a description of their week. The
     * social graph is already the thing E2EE cannot hide, and this would be a second copy of it
     * anybody could read.
     */
    history(me: string, cursor: string | null): Promise<MatchHistory>;

    /** A person's record and their standing against every achievement. */
    record(handle: string): Promise<PersonRecord | null>;
    ladder(handle: string, game: string | null, family: string): Promise<AchievementLadder | null>;

    /** The best ratings at one game, among people who have played enough games to have one. */
    /** `after` is the last rank already shown, so a page continues the numbering rather than restarting. */
    leaderboard(game: string, window: LeaderboardWindow, after?: number): Promise<Leaderboard>;

    watch(me: string, matchId: string, rev: number | null): Promise<MatchWatch | null>;

    proof(me: string, matchId: string): Promise<MatchProof | null>;

    /** Public tables with a game running on them, for somebody looking for one to watch. */
    watchable(me: string, game: string | null): Promise<WatchableTables>;
}
