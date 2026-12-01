/**
 * What the vault module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export {
    reclaimInput,
    stakeTerms,
    vaultAmountInput,
    vaultBreakInput,
    vaultGame,
    vaultGames,
    vaultGamesQuery,
    vaultState,
    vaultTermsInput
} from './vault.schema.ts';
export {
    type StakeTerms,
    type VaultGame,
    type VaultGames,
    type VaultPort,
    type VaultState
} from './vault.types.ts';
export {
    BPS,
    BREAK_DAYS,
    type BreakDays,
    CONSENT_MS,
    cutOf,
    ELIGIBILITIES,
    type Eligibility,
    eligibilityOf,
    ESCROW_STATES,
    type EscrowState,
    feeFor,
    fitsVault,
    LADDER_NURA,
    maskOf,
    MAX_FEE_BPS,
    MAX_SHARE_BPS,
    MAX_STAKE_NURA,
    MAX_STAKE_WEI,
    MIN_FEE_BPS,
    MIN_SHARE_BPS,
    MIN_TABLE_STAKE_WEI,
    onLadder,
    potOf,
    seatsOfMask,
    shareOf,
    STAKE_LADDER,
    STAKE_STEP_WEI,
    type Standing,
    WEI_PER_NURA,
    weiOf
} from './vault.policy.ts';
export { vaultRoutes } from './vault.routes.ts';
