/** Markets: forecasts on matches, positions and claims. The module's public surface. */
import { MarketDisclosure } from './entities/market-disclosure.entity.ts';
import { MarketPosition } from './entities/market-position.entity.ts';
import { Market } from './entities/market.entity.ts';

export * from './markets.contract.ts';
export { BEHIND_MOST_MS, choicesOf, type Ended, outcomeOf, verdictOf } from './markets.outcomes.ts';
export { createMarketPort, type MarketPortDeps } from './markets.port.ts';
export { marketsRoutes } from './markets.routes.ts';
export {
    createMarketService,
    GONE_AFTER_MS,
    type MarketHooks,
    marketRefusal,
    type MarketSweep
} from './markets.service.ts';
export { MarketDisclosure, MarketPosition, Market };

/** The module's entities, for the data source. */
export const MARKETS_ENTITIES = [MarketDisclosure, MarketPosition, Market];
