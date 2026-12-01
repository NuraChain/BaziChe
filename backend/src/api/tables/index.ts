/** Tables: where people sit down to play, quick tables, and parties that go to one together. The module's public surface. */
import { QuickTable } from './entities/quick-table.entity.ts';
import { TableRemoval } from './entities/table-removal.entity.ts';
import { TableSeat } from './entities/table-seat.entity.ts';
import { TableStake } from './entities/table-stake.entity.ts';
import { Table } from './entities/table.entity.ts';

export * from './tables.contract.ts';
export { createParties, type Parties, type PartiesDeps, type PartyWhy } from './party/party.parties.ts';
export { createPartyPort, type PartyPortDeps } from './party/party.port.ts';
export { partyRefusal, partyRefused } from './party/party.refusals.ts';
export { createRegistry, type Party, type Registry, type RegistryDeps, type Tombstone } from './party/party.registry.ts';
export {
    COOLDOWN_MS,
    ENDED_MS,
    IDLE_MS,
    INVITE_MS,
    INVITES_HELD,
    isPartyRefusal,
    PARTY_ENDS,
    PARTY_REFUSALS,
    PARTY_STAGES,
    type PartyEnd,
    type PartyRefusal,
    type PartyStage
} from './party/party.rules.ts';
export { CLOCK_DEFAULT, clockFor, type ClockId, clockOf, CLOCKS, isClock } from './tables.clocks.ts';
export { createTablePort, type TablePortDeps } from './tables.port.ts';
export {
    chairFor,
    type Quick,
    type QuickAsk,
    type QuickBlinds,
    type QuickClock,
    type QuickFilter,
    type QuickMake,
    type QuickMode,
    quickOf,
    type QuickRules,
    seatsByDefault
} from './tables.quick.ts';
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
export { guestChairs, type Partners, PARTNERS, teamsOf } from './tables.teams.ts';
export { voiceCall } from './tables.voice.ts';
export { callOf, scopeFor, VOICE_SCOPES, type VoiceScope } from './tables.voices.ts';
export { QuickTable, TableRemoval, TableSeat, TableStake, Table };

/** The module's entities, for the data source. */
export const TABLES_ENTITIES = [QuickTable, TableRemoval, TableSeat, TableStake, Table];
