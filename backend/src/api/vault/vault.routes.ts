import { feature } from '@azerothjs/http/api';
import { offChain, type SessionGuard } from '../../core/http/auth.ts';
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
            // A guest session is told the vault is not here at all, so no stake is ever offered to it.
            state: routes.get('/', { output: vaultState }, (context) => context.principal.guest === true
                ? { configured: false as const }
                : ports.vault.state(context.principal.userId)),

            accept: routes.post('/terms', { input: vaultTermsInput, output: vaultState }, (context) =>
            {
                offChain(context.principal);
                return ports.vault.accept(context.principal.userId);
            }),

            rest: routes.post('/break', { input: vaultBreakInput, output: vaultState }, (context) =>
            {
                offChain(context.principal);
                return ports.vault.rest(context.principal.userId, context.input.days);
            }),

            deposit: routes.post('/deposit', { input: vaultAmountInput, output: walletCall }, (context) =>
            {
                offChain(context.principal);
                return ports.vault.deposit(context.principal.userId, context.input.amount);
            }),

            withdraw: routes.post('/withdraw', { input: vaultAmountInput, output: walletCall }, (context) =>
            {
                offChain(context.principal);
                return ports.vault.withdraw(context.principal.userId, context.input.amount);
            }),

            games: routes.get('/games', { query: vaultGamesQuery, output: vaultGames },
                (context) => ports.vault.games(context.principal.userId, context.query.cursor ?? null)),

            reclaim: routes.post('/reclaim', { input: reclaimInput, output: walletCall }, (context) =>
            {
                offChain(context.principal);
                return ports.vault.reclaim(context.principal.userId, context.input.id);
            })
        }))
    };
}
