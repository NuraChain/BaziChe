import { enumOf, number, object } from '@azerothjs/schema';
import { string } from '../../core/lib/wire.ts';

const HEX = /^0x[0-9a-fA-F]*$/;
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const HASH = /^0x[0-9a-fA-F]{64}$/;
const QUANTITY = /^(0x[0-9a-fA-F]{1,64}|[0-9]{1,78})$/;

/**
 * A call a browser wallet is about to sign: what the server composed for it, and who signs.
 *
 * The bounds are generous for any call this product composes and small enough that the route is
 * no way to hand the RPC something large.
 */
export const walletPrepareInput = object({
    from: string({ pattern: ADDRESS }),
    to: string({ pattern: ADDRESS }),
    data: string({ pattern: HEX, max: 131_072 }),
    value: string({ pattern: QUANTITY }).optional(),
    gasPrice: string({ pattern: QUANTITY }).optional()
});

/** What a signature still needs from the chain: quantities as decimal strings, because they outgrow a number. */
export const walletPrepared = object({
    chainId: number(),
    nonce: number(),
    gas: string(),
    gasPrice: string()
});

/** A transaction the browser wallet signed, serialized, to be broadcast as it is. */
export const walletSendInput = object({ raw: string({ pattern: HEX, min: 4, max: 262_144 }) });

export const walletSent = object({ hash: string() });

export const walletReceipt = object({ state: enumOf(['pending', 'landed', 'reverted'] as const) });

export const walletHash = string({ pattern: HASH });
