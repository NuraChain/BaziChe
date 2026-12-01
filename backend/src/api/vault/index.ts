/** Vault: staking NURA on tables, escrows and the terms people accept. The module's public surface. */
import { EscrowSeat } from './entities/escrow-seat.entity.ts';
import { Escrow } from './entities/escrow.entity.ts';
import { PaidAccount } from './entities/paid-account.entity.ts';
import { StakeConsent } from './entities/stake-consent.entity.ts';

export * from './vault.contract.ts';
export { createVaultAdmin, stuckOf } from './vault.admin.ts';
export { createVaultPort, type VaultPortDeps } from './vault.port.ts';
export { rateOf, setUsdRate, usdRate } from './vault.rate.ts';
export { vaultRoutes } from './vault.routes.ts';
export {
    createStakeService,
    notAmount,
    notOpen,
    type StakeHooks,
    type StakeSweep,
    wireCall
} from './vault.service.ts';
export { EscrowSeat, Escrow, PaidAccount, StakeConsent };

/** The module's entities, for the data source. */
export const VAULT_ENTITIES = [EscrowSeat, Escrow, PaidAccount, StakeConsent];
