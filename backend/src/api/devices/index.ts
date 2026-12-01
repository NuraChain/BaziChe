/** Devices: the keys a person's devices hold, enrolling them, and recovering them. The module's public surface. */
import { Device } from './entities/device.entity.ts';
import { RecoveryNonce } from './entities/recovery-nonce.entity.ts';
import { RecoveryVault } from './entities/recovery-vault.entity.ts';

export * from './devices.contract.ts';
export * from './devices.id.ts';
export * from './devices.peers.ts';
export * from './devices.port.ts';
export * from './devices.recovery-service.ts';
export * from './devices.recovery.ts';
export * from './devices.resource.ts';
export * from './devices.routes.ts';
export * from './devices.service.ts';
export { Device, RecoveryNonce, RecoveryVault };

/** The module's entities, for the data source. */
export const DEVICES_ENTITIES = [Device, RecoveryNonce, RecoveryVault];
