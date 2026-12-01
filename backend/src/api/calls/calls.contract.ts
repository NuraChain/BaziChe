/**
 * What the calls module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export {
    answerInput,
    callHandInput,
    callHistory,
    callHoldInput,
    callInput,
    callPerson,
    callPersonInput,
    callRecord,
    callsState,
    callView,
    voiceChatState
} from './calls.schema.ts';
export {
    type CallHistory,
    type CallPort,
    type CallRecord,
    type CallsState,
    type CallView,
    type VoiceChatState
} from './calls.types.ts';
export { CALL_REFUSALS, type CallRefusal } from './calls.refusals.ts';
export { callsRoutes } from './calls.routes.ts';
export {
    ALONE_SECONDS,
    CALL_ENDINGS,
    CALL_KINDS,
    CALL_ROOM,
    CALL_STATES,
    type CallEnding,
    type CallKind,
    type CallState,
    EMPTY_SECONDS,
    GROUP_CALL_MOST,
    RING_SECONDS
} from './calls.rules.ts';
