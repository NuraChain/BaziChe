import { feature } from '@azerothjs/http/api';
import type { MatchPort } from '../matches/matches.types.ts';
import { gameList, leaderboard, leaderboardQuery, liveCounts } from './games.schema.ts';
import type { CataloguePort } from './games.types.ts';

/**
 * The whole API, declared once.
 *
 * Every route name is written exactly once: it keys this object, the manifest, the browser's
 * `client.<feature>.<route>`, and the OpenAPI operation.
 *
 * Handlers are taken from `ports` rather than imported, which is what keeps this file - and
 * therefore the browser's typed client - clear of the server's decorated entities. See
 * `./ports.ts` for why that matters.
 */
/**
 * The leaderboard's cursor, which arrives as text because every query parameter does.
 *
 * Anything that is not a non-negative whole number is treated as no cursor at all rather than as an
 * error: a board asked for with a junk `after` is a board somebody should still get, from the top.
 * The ceiling keeps it away from the integer comparison it ends up in, where an out-of-range value
 * is a 22003 and reaches a person as a 500.
 */
function rankAfter(raw: string | undefined): number | undefined
{
    if (raw === undefined)
    {
        return undefined;
    }

    const after = Number(raw);

    return Number.isSafeInteger(after) && after >= 0 && after <= 1_000_000 ? after : undefined;
}

/** Games: the catalogue, who is playing now, and the leaderboards: the routes. */
export function gamesRoutes(ports: { catalogue: CataloguePort; match: MatchPort })
{
    return {
        catalogue: feature('/catalogue', (routes) => ({
            /**
             * The game catalogue. Unguarded on purpose - the signed-out landing page lists games
             * too, and nothing here is anyone's private data.
             */
            games: routes.get('/games', { output: gameList }, () => ports.catalogue.games()),

            /** What is actually being played. Counted from open tables, never simulated. */
            live: routes.get('/live', { output: liveCounts }, () => ports.catalogue.live()),

            /**
             * The best ratings at one game.
             *
             * Unguarded with the rest of the catalogue: a rating is the aggregate a profile already
             * publishes, and a board nobody can see until they sign in is a board that cannot say
             * what the place is like.
             */
            leaderboard: routes.get('/games/:game/leaderboard', { output: leaderboard, query: leaderboardQuery }, (context) =>
                ports.match.leaderboard(context.params.game, context.query.window ?? 'all', rankAfter(context.query.after)))
        }))
    };
}
