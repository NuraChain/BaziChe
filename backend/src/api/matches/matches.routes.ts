import { NotFoundError } from '@azerothjs/http';
import { feature } from '@azerothjs/http/api';
import type { SessionGuard } from '../../core/http/auth.ts';
import { sinceQuery } from '../../core/lib/wire.ts';
import { matchHistory } from '../profile/profile.contract.ts';
import {
    historyQuery,
    matchAck,
    matchActionInput,
    matchDelta,
    matchPlayInput,
    matchProof,
    matchView,
    matchWatch
} from './matches.schema.ts';
import type { MatchPort } from './matches.types.ts';

/** Matches: games being played and played, the actions in them and their records: the routes. */
export function matchesRoutes(ports: { match: MatchPort }, session: SessionGuard)
{
    return {
        /**
         * A game being played.
         *
         * Two verbs, and neither names a destination. `roll` carries no value - the die is drawn on
         * this side, inside the transaction, after the caller has been authorised - and `move`
         * names one of the caller's own tokens, never a square. There is no route anywhere that
         * accepts a dice result, and `tests/ludo-dice.spec.ts` reads these declarations to prove it.
         *
         * A match this caller is not playing answers exactly as one that does not exist.
         */
        matches: feature('/matches', [session], (routes) => ({
            /**
             * Declared BEFORE `/:id`, because a literal that a parameter pattern also matches is a
             * route the parameter can swallow: `/matches/history` read as a match whose id is the
             * word `history` is a 404 nobody would ever attribute to route order.
             */
            history: routes.get('/history', { query: historyQuery, output: matchHistory }, (context) =>
                ports.match.history(context.principal.userId, context.query.cursor ?? null)),

            view: routes.get('/:id', { output: matchView }, async (context) =>
            {
                const found = await ports.match.view(context.principal.userId, context.params.id);

                if (found === null)
                {
                    throw new NotFoundError('No game there.');
                }

                return found;
            }),

            since: routes.get('/:id/since', { query: sinceQuery, output: matchDelta }, async (context) =>
            {
                const rev = Number.parseInt(context.query.rev ?? '0', 10);
                const found = await ports.match.since(context.principal.userId, context.params.id, Number.isFinite(rev) ? rev : 0);

                if (found === null)
                {
                    throw new NotFoundError('No game there.');
                }

                return found;
            }),

            watch: routes.get('/:id/watch', { query: sinceQuery, output: matchWatch }, async (context) =>
            {
                const asked = context.query.rev ?? '';
                const found = await ports.match.watch(context.principal.userId, context.params.id, /^\d{1,15}$/.test(asked) ? Number(asked) : null);

                if (found === null)
                {
                    throw new NotFoundError('No game to watch there.');
                }

                return found;
            }),

            proof: routes.get('/:id/proof', { output: matchProof }, async (context) =>
            {
                const found = await ports.match.proof(context.principal.userId, context.params.id);

                if (found === null)
                {
                    throw new NotFoundError('No game there.');
                }

                return found;
            }),

            play: routes.post('/:id/play', { input: matchPlayInput, output: matchAck },
                (context) => ports.match.play(context.principal.userId, context.params.id, context.input)),

            resign: routes.post('/:id/resign', { input: matchActionInput, output: matchAck },
                (context) => ports.match.resign(context.principal.userId, context.params.id, context.input))
        }))
    };
}
