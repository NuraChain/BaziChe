import type { Infer } from '@azerothjs/schema';
import { gameSummary, gameList, siteNotice, liveCounts, standing, leaderboardWindow, leaderboard } from './games.schema.ts';

export type GameSummary = Infer<typeof gameSummary>;

export type GameList = Infer<typeof gameList>;

export type SiteNotice = Infer<typeof siteNotice>;

export type LiveCounts = Infer<typeof liveCounts>;

/**
 * How far back a board looks.
 *
 * Four windows rather than one, because "the best players" and "who has been at it this week" are
 * different questions and a single all-time board only ever answers the first - which is the board
 * nobody new can ever appear on.
 *
 * The boundaries are Postgres `date_trunc` over `now()`, so they are the SERVER's day and month.
 * That is stated rather than hidden: somebody in Tehran sees a board that turns over at UTC
 * midnight, which is a real limitation and a smaller one than storing everybody's timezone to fix.
 */
export type Standing = Infer<typeof standing>;

export type LeaderboardWindow = Infer<typeof leaderboardWindow>;

export type Leaderboard = Infer<typeof leaderboard>;

export interface CataloguePort
{
    /** Every game, in display order, each with the rules a table of it may be configured with. */
    games(): Promise<GameList>;

    /** Every achievement definition, in display order. Who has earned what is a different port. */

    /**
     * How many people are at a table of each game right now, counted.
     *
     * Unguarded like the rest of the catalogue: it is a count of open public tables, which is what
     * a landing page shows a stranger to say the place is alive.
     */
    live(): Promise<LiveCounts>;
}
