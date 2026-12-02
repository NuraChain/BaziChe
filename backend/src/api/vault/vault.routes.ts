import { feature } from '@azerothjs/http/api';
import type { SessionGuard } from '../../core/http/auth.ts';
import { walletCall } from '../../core/lib/wire.ts';
import {
    reclaimInput,
    vaultAmountInput,
    vaultBreakInput,
    vaultGames,
    vaultGamesQuery,
    vaultState,
    vaultTermsInput
} from './vault.schema.ts';
import type { VaultPort } from './vault.types.ts';

/** Vault: staking NURA on tables, escrows and the terms people accept: the routes. */
export function vaultRoutes(ports: { vault: VaultPort }, session: SessionGuard)
{
    return {
        vault: feature('/vault', [session], (routes) => ({
            state: routes.get('/', { output: vaultState }, (context) => ports.vault.state(context.principal.userId)),

            accept: routes.post('/terms', { input: vaultTermsInput, output: vaultState }, (context) => ports.vault.accept(context.principal.userId)),

            rest: routes.post('/break', { input: vaultBreakInput, output: vaultState }, (context) => ports.vault.rest(context.principal.userId, context.input.days)),

            deposit: routes.post('/deposit', { input: vaultAmountInput, output: walletCall }, (context) => ports.vault.deposit(context.principal.userId, context.input.amount)),

            withdraw: routes.post('/withdraw', { input: vaultAmountInput, output: walletCall }, (context) => ports.vault.withdraw(context.principal.userId, context.input.amount)),

            games: routes.get('/games', { query: vaultGamesQuery, output: vaultGames },
                (context) => ports.vault.games(context.principal.userId, context.query.cursor ?? null)),

            reclaim: routes.post('/reclaim', { input: reclaimInput, output: walletCall }, (context) => ports.vault.reclaim(context.principal.userId, context.input.id))
        }))
    };
}
