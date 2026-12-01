/** Devices: the keys a person's devices hold, enrolling them, and recovering them. The module's public surface. */
import { Device } from './entities/device.entity.ts';
import { RecoveryNonce } from './entities/recovery-nonce.entity.ts';
import { RecoveryVault } from './entities/recovery-vault.entity.ts';

export * from './devices.contract.ts';
export { DEVICE_ID_LENGTH, deviceIdFrom, deviceIdMatches, isDeviceId } from './devices.id.ts';
export { createPeerDevices, type PeerDeviceRow, type SignerRow } from './devices.peers.ts';
export { createDevicePort, type DevicePortDeps } from './devices.port.ts';
export { type ArchiveRow, createRecoveryService, type VaultInput, type VaultRow } from './devices.recovery-service.ts';
export { RECOVERY_PROTOCOL, recoveryChallenge } from './devices.recovery.ts';
export { deviceLine, namesDevice } from './devices.resource.ts';
export { devicesRoutes } from './devices.routes.ts';
export {
    type AttestationProof,
    createDeviceService,
    type DeviceConfig,
    type DeviceRow,
    type EnrolInput
} from './devices.service.ts';
export { Device, RecoveryNonce, RecoveryVault };

/** The module's entities, for the data source. */
export const DEVICES_ENTITIES = [Device, RecoveryNonce, RecoveryVault];
