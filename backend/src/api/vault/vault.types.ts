import type { Infer } from '@azerothjs/schema';
import type { vaultGames, vaultGame, vaultState, stakeTerms } from './vault.schema.ts';
import type { WalletCall } from '../../core/lib/wire.ts';
import type { BreakDays } from './vault.policy.ts';

export type VaultState = Infer<typeof vaultState>;

export type VaultGame = Infer<typeof vaultGame>;

export type VaultGames = Infer<typeof vaultGames>;

export type StakeTerms = Infer<typeof stakeTerms>;

export interface VaultPort
{
    state(me: string): Promise<VaultState>;

    accept(me: string): Promise<VaultState>;

    rest(me: string, days: BreakDays): Promise<VaultState>;

    deposit(me: string, amount: string): Promise<WalletCall>;

    withdraw(me: string, amount: string): Promise<WalletCall>;

    games(me: string, cursor: string | null): Promise<VaultGames>;

    reclaim(me: string, escrowId: string): Promise<WalletCall>;
}
