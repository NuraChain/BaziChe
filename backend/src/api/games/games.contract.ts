/**
 * What the games module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export {
    gameList,
    gameLive,
    gameStatus,
    gameSummary,
    leaderboard,
    leaderboardQuery,
    leaderboardWindow,
    liveCounts,
    siteNotice,
    standing,
    tableRules
} from './games.schema.ts';
export {
    type CataloguePort,
    type GameList,
    type GameSummary,
    type Leaderboard,
    type LeaderboardWindow,
    type LiveCounts,
    type SiteNotice,
    type Standing
} from './games.types.ts';
export { gamesRoutes } from './games.routes.ts';
export { GAME_SEEDS, PAID_GAMES } from './games.seeds.ts';
