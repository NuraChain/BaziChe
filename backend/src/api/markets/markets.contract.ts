/**
 * What the markets module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export {
    marketChoice,
    marketClaimInput,
    marketClaimSentInput,
    marketLook,
    marketPaying,
    marketPosition,
    marketPositionInput,
    marketPositions,
    marketPositionsQuery,
    marketSentInput,
    marketsState,
    marketView
} from './markets.schema.ts';
export {
    type MarketChoice,
    type MarketLook,
    type MarketPaying,
    type MarketPort,
    type MarketPositions,
    type MarketPositionView,
    type MarketsState,
    type MarketView
} from './markets.types.ts';
export { BEHIND_MOST_MS, choicesOf, type Ended, outcomeOf, verdictOf } from './markets.outcomes.ts';
export {
    type Choice,
    LEAST_STAKE_NURA,
    MARKET_FEE_BPS,
    MARKET_MAY,
    MARKET_PRESETS_NURA,
    MARKET_STATES,
    MARKET_WINDOW_MS,
    type MarketMay,
    type MarketState,
    MAX_PER_BETTOR_NURA,
    MAX_PER_DAY_NURA,
    MAX_POOL_NURA,
    MAX_STAKE_NURA,
    MIN_BETTORS,
    MIN_OUTCOMES,
    POSITION_STATES,
    type PositionState,
    TICKET_LIFE_MS
} from './markets.policy.ts';
export { isMarketRefusal, MARKET_REFUSALS, type MarketRefusal } from './markets.refusals.ts';
export { marketsRoutes } from './markets.routes.ts';
