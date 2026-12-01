/**
 * What the devices module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export {
    archiveEntry,
    archiveInput,
    archiveList,
    attestation,
    conversationDevices,
    conversationMember,
    conversationSigners,
    device,
    deviceLabelInput,
    deviceList,
    deviceRef,
    enrolInput,
    peerDevice,
    peerSigner,
    recoveryChallengeInput,
    recoveryChallengeOut,
    recoveryRestoreInput,
    recoveryRestoreOut,
    recoveryState,
    recoveryVaultInput
} from './devices.schema.ts';
export {
    type ArchiveList,
    type Attestation,
    type ConversationDevices,
    type ConversationSigners,
    type Device,
    type DeviceList,
    type DevicePort,
    type PeerDevice,
    type PeerSigner,
    type RecoveryState
} from './devices.types.ts';
export { RECOVERY_PROTOCOL, recoveryChallenge } from './devices.recovery.ts';
export { deviceLine, namesDevice } from './devices.resource.ts';
export { devicesRoutes } from './devices.routes.ts';
