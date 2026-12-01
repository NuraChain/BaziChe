/** Games: the catalogue, who is playing now, and the leaderboards. The module's public surface. */
import { GameRule } from './entities/game-rule.entity.ts';
import { Game } from './entities/game.entity.ts';

export * from './games.contract.ts';
export { type CataloguePortDeps, createCataloguePort } from './games.port.ts';
export { createCatalogueService } from './games.service.ts';
export { type Stakes } from './entities/game-rule.entity.ts';
export { type GameStatus } from './entities/game.entity.ts';
export { GameRule, Game };

/** The module's entities, for the data source. */
export const GAMES_ENTITIES = [GameRule, Game];
