/** Tables: where people sit down to play, quick tables, and parties that go to one together. The module's public surface. */
import { QuickTable } from './entities/quick-table.entity.ts';
import { TableRemoval } from './entities/table-removal.entity.ts';
import { TableSeat } from './entities/table-seat.entity.ts';
import { TableStake } from './entities/table-stake.entity.ts';
import { Table } from './entities/table.entity.ts';

export * from './tables.contract.ts';
export { createPartyPort, type PartyPortDeps } from './party/party.port.ts';
export { partyRefusal, partyRefused } from './party/party.refusals.ts';
export { createTablePort, type TablePortDeps } from './tables.port.ts';
export { tablesRoutes } from './tables.routes.ts';
export {
    createTableService,
    gameOff,
    gameOn,
    lockingAt,
    lockTable,
    type MoneyRow,
    noInvitee,
    seatAt,
    SEATED_MAX,
    type SeatRow,
    standUp,
    stillLocking,
    tableRefusal,
    type TableRow
} from './tables.service.ts';
export { strikes, type WaitingSeat } from './tables.sweep.ts';
export { voiceCall } from './tables.voice.ts';
export { QuickTable, TableRemoval, TableSeat, TableStake, Table };

/** The module's entities, for the data source. */
export const TABLES_ENTITIES = [QuickTable, TableRemoval, TableSeat, TableStake, Table];
