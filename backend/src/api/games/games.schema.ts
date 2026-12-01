import { enumOf, object, array, number, boolean } from '@azerothjs/schema';
import { string } from '../../core/lib/wire.ts';
import { CLOCKS } from '../../domains/table/clocks.ts';
import { PARTNERS } from '../../domains/table/teams.ts';

export const gameStatus = enumOf(['available', 'coming-soon', 'disabled']);

export const tableRules = object({
    seats: array(number()),
    modes: array(string()),

    /** Empty means the game has no score target - true of poker and ludo, not a missing value. */
    targets: array(number()),
    stakes: enumOf(['none', 'play-money']),
    partners: enumOf(PARTNERS),
    hasCube: boolean(),
    hasBlinds: boolean(),

    /** The time controls a live table is offered (`table/clocks.ts`). Empty means the game has none. */
    clocks: array(enumOf(CLOCKS))
});

/**
 * A game as the server defines it.
 *
 * No `anchor`, `rotation`, `table` or `set`: those are 3D scene geometry for the landing page's
 * market, they change only when a Blender script changes, and that route is `render: 'static'` -
 * it must paint with no JavaScript and no server. The client merges this row with its own
 * geometry by id.
 */
export const gameSummary = object({
    id: string(),
    slug: string(),
    nameKey: string(),
    blurbKey: string(),
    categoryKey: string(),
    category: enumOf(['cards', 'board']),
    minPlayers: number(),
    maxPlayers: number(),
    status: gameStatus,
    rules: tableRules
});

export const gameList = object({ games: array(gameSummary) });

/**
 * How busy a game is, right now, counted rather than simulated.
 *
 * `catalogue.store.ts` drifted these two numbers on a seeded RNG because no table had ever been
 * opened, and the rule written beside them was that they go the moment the server answers with real
 * counts. This is that answer.
 */
export const gameLive = object({
    game: string(),
    status: gameStatus,
    playing: number(),
    tables: number()
});

export const siteNotice = object({ id: string(), en: string(), fa: string(), until: string() });

export const liveCounts = object({ games: array(gameLive), notice: siteNotice.optional() });

/**
 * One row of a game's leaderboard: a person, their rating and what it was earned on.
 *
 * `played` travels beside `rating` deliberately. A rating on its own invites the reading that a
 * number near the top was hard-won, and the honest qualifier is how many games are behind it -
 * which is also what the `MIN_PLAYED` floor on the query is for.
 */
export const standing = object({
    handle: string(),

    /**
     * Enough to draw the row, and deliberately less than a person.
     *
     * It travels WITH the row rather than being fetched per name, because a leaderboard is the one
     * list in this product where nearly every row is somebody the reader has never been told about:
     * a payload of bare handles made twenty rows twenty requests, which is the shape that took the
     * rate limiter out during the responsive matrix.
     *
     * But this route is UNGUARDED with the rest of the catalogue, so whatever is here is published
     * to anybody at all - and it shipped for one commit as a whole `personSummary`, which carries a
     * bio and `isMinor`. Every other route that says who somebody is sits behind a session. A
     * child-safety flag broadcast to the open internet is not a thing to hand over so an avatar can
     * be the right colour, and a name and a hue are all an avatar asks for.
     */
    person: object({
        handle: string(),
        displayName: string(),
        hue: number(),

        /** Looks somebody bought to be seen in: public by what they are. */
        deco: string().optional(),
        nameplate: string().optional()
    }),

    rating: number(),
    played: number(),
    won: number(),

    /**
     * Where this row stands, counted by the SERVER over the whole board.
     *
     * The client used to draw it as `standings.indexOf(row) + 1`, which is right only while the
     * board is one page that starts at the top - and wrong the moment anything is paged, or a row
     * is shown out of band. It is also O(n^2) over the array it is searching.
     *
     * Ties share a rank: two people on the same XP with the same rating are both 4th, because the
     * order that separates them is `handle` and being earlier in the alphabet is not an achievement.
     */
    rank: number(),

    /**
     * What this person earned, over the window being asked about.
     *
     * The board RANKS by this rather than by rating, and the two say different things on purpose.
     * A rating is a running estimate of how well somebody plays and it can go down; XP is a count
     * of what they did, so it only goes up and it can be summed over a month. Ranking a monthly
     * board by rating would just be the all-time board with the inactive hidden.
     */
    xp: number()
});

export const leaderboardWindow = enumOf(['today', 'month', 'year', 'all', 'season']);

export const leaderboardQuery = object({
    window: leaderboardWindow.optional(),

    /**
     * Where the next page starts, as the last rank already shown.
     *
     * A rank rather than a row-value keyset, which is what `matches/history` uses and what this
     * would normally copy. The board's order is already a total one, but the RANK has to be
     * computed over every row whichever page is asked for - so the window function runs regardless,
     * and once it has, "everything after rank 20" is both the cheapest predicate and the only one
     * that keeps the numbers on the second page continuous with the first.
     *
     * A STRING on the wire, like every other cursor in this api, because a query parameter always
     * IS one - `?after=10` arrives as `"10"`, and a `number()` here refused it as "Expected a
     * number" on every request that tried to page. `matches/history` and `notifications` both carry
     * their cursor as a string for the same reason, so this is the shape rather than an exception.
     *
     * Bounded and parsed on the far side of the boundary: it reaches a comparison against an
     * integer, and an unbounded value there is a 22003 - the class of 500 this server has now been
     * bitten by three times.
     */
    after: string({ max: 12 }).optional()
});

export const leaderboard = object({
    game: string(),
    window: leaderboardWindow,
    standings: array(standing),

    /** Absent when this is the last page, exactly as the history cursor is. */
    cursor: number().optional(),

    /** On the `season` window, the season it ranks; absent between seasons, when that board is empty. */
    season: object({ number: number(), name: string(), startedAt: string(), endsAt: string() }).optional()
});
