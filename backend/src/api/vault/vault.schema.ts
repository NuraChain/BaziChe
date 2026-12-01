import { object, union, literal, number, record, boolean, array, enumOf } from '@azerothjs/schema';
import { string } from '../../core/lib/wire.ts';
import { BREAK_DAYS, ELIGIBILITIES, ESCROW_STATES } from './vault.policy.ts';

const vaultBalances = object({
    address: string(),
    free: string(),
    locked: string(),
    wallet: string()
});

export const vaultState = union([
    object({ configured: literal(false) }),
    object({
        configured: literal(true),
        vault: string(),
        chainId: number(),
        fee: number(),

        /** The fee each game is played at; a game named nowhere is played at `fee`. */
        games: record(number()),
        maxStake: string(),
        reclaimAfter: number(),
        paused: boolean(),
        ladder: array(string()),

        /** NURA per dollar in wei, as the staff set it, for the shortcuts that open a table; absent while none is set. */
        usd: string().optional(),
        may: enumOf(ELIGIBILITIES),
        breakUntil: string().optional(),
        balances: vaultBalances.optional()
    })
]);

export const vaultAmountInput = object({ amount: string({ max: 40 }) });

export const vaultGame = object({
    id: string(),
    game: string(),
    amount: string(),
    feeBps: number(),
    seats: number(),
    seat: number(),
    state: enumOf(ESCROW_STATES),
    won: boolean().optional(),
    share: string().optional(),
    openTx: string().optional(),
    closeTx: string().optional(),
    match: string().optional(),
    at: string()
});

export const vaultGames = object({ games: array(vaultGame), cursor: string().optional() });

export const vaultGamesQuery = object({ cursor: string({ max: 80 }).optional() });

export const reclaimInput = object({ id: string({ max: 36 }) });

export const vaultBreakInput = object({ days: union(BREAK_DAYS.map((days) => literal(days))) });

export const vaultTermsInput = object({ adult: literal(true) });

export const stakeTerms = object({ typedData: string(), deadline: string() });
