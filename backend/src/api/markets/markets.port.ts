import type { createMarketService } from './markets.service.ts';
import type { MarketPort } from './markets.types.ts';

/** What createMarketPort is given by the composition root. */
export interface MarketPortDeps
{
    markets: ReturnType<typeof createMarketService>;
}

/** Markets: forecasts on matches, positions and claims: the port the routes call. */
export function createMarketPort({ markets }: MarketPortDeps): MarketPort
{
    return {
        state: (me) => markets.state(me),
        disclose: (me) => markets.disclose(me),
        view: (me, matchId) => markets.view(me, matchId),
        place: (me, marketId, input) => markets.place(me, marketId, input),
        one: (me, id) => markets.one(me, id),
        sent: (me, id, hash) => markets.sent(me, id, hash),
        positions: (me, cursor) => markets.positions(me, cursor),
        claim: (me, ids) => markets.claim(me, ids),
        claimSent: (me, hash, ids) => markets.claimSent(me, hash, ids)
    };
}
