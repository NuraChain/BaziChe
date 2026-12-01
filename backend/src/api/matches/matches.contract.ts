/**
 * What the matches module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export {
    historyQuery,
    matchAck,
    matchActionInput,
    matchDelta,
    matchEvent,
    matchPlayer,
    matchPlayInput,
    matchProof,
    matchView,
    matchWatch,
    watchableTable,
    watchableTables
} from './matches.schema.ts';
export {
    type Applied,
    type MatchEvent,
    type MatchEventLog,
    type MatchPort,
    type MatchProof,
    type MatchView,
    type MatchWatch,
    type WatchableTables
} from './matches.types.ts';
export { isRefusal, REFUSALS, type RefusalWord } from './matches.refusals.ts';
export { matchesRoutes } from './matches.routes.ts';
