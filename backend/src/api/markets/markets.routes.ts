import { feature } from '@azerothjs/http/api';
import { offChain, type SessionGuard } from '../../core/http/auth.ts';
import { walletCall } from '../../core/lib/wire.ts';
import {
    marketClaimInput,
    marketClaimSentInput,
    marketLook,
    marketPaying,
    marketPosition,
    marketPositionInput,
    marketPositions,
    marketPositionsQuery,
    marketSentInput,
    marketsState
} from './markets.schema.ts';
import type { MarketPort } from './markets.types.ts';

/** Markets: forecasts on matches, positions and claims: the routes. */
export function marketsRoutes(ports: { markets: MarketPort }, session: SessionGuard)
{
    return {
        markets: feature('/markets', [session], (routes) => ({
            state: routes.get('/', { output: marketsState }, (context) => context.principal.guest === true
                ? { open: false as const }
                : ports.markets.state(context.principal.userId)),

            disclose: routes.post('/disclosure', { output: marketsState }, (context) =>
            {
                offChain(context.principal);
                return ports.markets.disclose(context.principal.userId);
            }),

            /** The market on a game the reader may watch, opened the first time anybody asks while it may take positions; none where there is none. */
            game: routes.get('/matches/:match', { output: marketLook }, (context) =>
                ports.markets.view(context.principal.userId, context.params.match)),

            /**
             * A position, and the call the reader's wallet sends to place it. Nothing is held for the
             * answer: the position counts once `ArcadeMarkets` holds it under its ticket.
             */
            place: routes.post('/:id/positions', { input: marketPositionInput, output: marketPaying }, (context) =>
            {
                offChain(context.principal);
                return ports.markets.place(context.principal.userId, context.params.id, context.input);
            }),

            positions: routes.get('/positions', { query: marketPositionsQuery, output: marketPositions },
                (context) => ports.markets.positions(context.principal.userId, context.query.cursor ?? null)),

            one: routes.get('/positions/:id', { output: marketPosition }, (context) => ports.markets.one(context.principal.userId, context.params.id)),

            sent: routes.post('/positions/:id/sent', { input: marketSentInput, output: marketPosition },
                (context) => ports.markets.sent(context.principal.userId, context.params.id, context.input.hash)),

            claim: routes.post('/claims', { input: marketClaimInput, output: walletCall }, (context) =>
            {
                offChain(context.principal);
                return ports.markets.claim(context.principal.userId, context.input.positions);
            }),

            claimSent: routes.post('/claims/sent', { input: marketClaimSentInput, output: marketPositions },
                (context) => ports.markets.claimSent(context.principal.userId, context.input.hash, context.input.positions))
        }))
    };
}
