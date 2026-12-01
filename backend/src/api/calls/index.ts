/** Calls: ringing people, answering, and voice chats in groups. The module's public surface. */
import { CallParticipant } from './entities/call-participant.entity.ts';
import { Call } from './entities/call.entity.ts';

export * from './calls.contract.ts';
export { type CallPortDeps, createCallPort } from './calls.port.ts';
export { callFrames } from './calls.realtime.ts';
export { callMoved, callOfRoom, callRoom, roomOf } from './calls.rooms.ts';
export { callsRoutes } from './calls.routes.ts';
export {
    type CallChange,
    type CallGate,
    type CallGroups,
    type CallPerson,
    callRefusal,
    type CallRow,
    type CallService,
    createCallService,
    ENDED_SECONDS,
    HISTORY_PAGE,
    type RoomCall
} from './calls.service.ts';
export { CallParticipant, Call };

/** The module's entities, for the data source. */
export const CALLS_ENTITIES = [CallParticipant, Call];
