/**
 * What the tables module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export {
    leaveInput,
    openQuery,
    partyEnd,
    partyEnded,
    partyInput,
    partyInvite,
    partyStage,
    partyState,
    partyView,
    quickStakeInput,
    readyInput,
    seatResult,
    tableBlinds,
    tableCreateInput,
    tableLinkAudience,
    tableList,
    tableMode,
    tableMoney,
    tablePrivacy,
    tableQuickInput,
    tableSeat,
    tableStatus,
    tableSummary,
    voiceScope,
    voiceSwitch
} from './tables.schema.ts';
export {
    type PartyInvite,
    type PartyPort,
    type PartyState,
    type PartyView,
    type TableLinkAudience,
    type TableMoney,
    type TablePort,
    type TablePrivacy,
    type TableSeat,
    type TableStatus,
    type TableSummary
} from './tables.types.ts';
export { createParties, type Parties, type PartiesDeps, type PartyWhy } from './party/party.parties.ts';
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
export { TABLE_NAME, TABLE_NAME_MAX } from './tables.name.ts';
export { isTableRefusal, TABLE_REFUSALS, type TableRefusal } from './tables.refusals.ts';
export { strikes, type WaitingSeat } from './tables.sweep.ts';
export { guestChairs, type Partners, PARTNERS, teamsOf } from './tables.teams.ts';
export { callOf, scopeFor, VOICE_SCOPES, type VoiceScope } from './tables.voices.ts';
