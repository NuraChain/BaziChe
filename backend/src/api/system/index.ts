/** System players: the server's own players, who fill tables people have waited at. The module's public surface. */
import { SystemPlayer } from './entities/system-player.entity.ts';

export * from './system.contract.ts';
export {
    createSystemAdmin,
    type GameRow,
    gamesAfter,
    gamesText,
    playerOf,
    type PlayerRow,
    settingsOf,
    settingsText,
    strategiesOf,
    type Strategy,
    SYSTEM_PLAYERS_PAGE,
    type SystemAdmin,
    systemViewOf,
    unknownGames
} from './system.admin.ts';
export {
    AFTER_LEAST_MS,
    AFTER_MOST_MS,
    afterDelay,
    ALONE_LEAST_MS,
    ALONE_MOST_MS,
    aloneDelay,
    type Board,
    boardOf,
    type Chair,
    createSeatFiller,
    fillable,
    type FillHooks,
    type FillSweep,
    LATELY_MS,
    STALL_MS,
    standUps,
    type StandWhy,
    startsWith,
    systemChairFor,
    waitingSince
} from './system.fill.ts';
export { type Held, systemRefusal } from './system.guard.ts';
export { looksStaff, type SystemName, systemNameOf } from './system.names.ts';
export { poolStep, styleOf, systemUserOf, takeIdle, type Wanted } from './system.pool.ts';
export { hasSystemSeat, isSystem, notSystem } from './system.sql.ts';
export { SystemPlayer };

/** The module's entities, for the data source. */
export const SYSTEM_ENTITIES = [SystemPlayer];
