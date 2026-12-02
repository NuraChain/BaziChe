import type { Infer } from '@azerothjs/schema';

import type { walletPrepared, walletPrepareInput, walletReceipt, walletSendInput, walletSent } from './wallet.schema.ts';

export type WalletPrepareInput = Infer<typeof walletPrepareInput>;
export type WalletPrepared = Infer<typeof walletPrepared>;
export type WalletSendInput = Infer<typeof walletSendInput>;
export type WalletSent = Infer<typeof walletSent>;
export type WalletReceipt = Infer<typeof walletReceipt>;

/**
 * The chain, as a wallet that lives in the browser needs it.
 *
 * An extension wallet talks to its own node. A browser wallet has none, so it asks this server,
 * which already talks to NuraChain: the few reads a signature needs, the broadcast of what it
 * signed, and whether that landed. The server never sees a key and never signs anything here.
 */
export interface WalletPort
{
    prepare(input: WalletPrepareInput): Promise<WalletPrepared>;

    send(input: WalletSendInput): Promise<WalletSent>;

    receipt(hash: string): Promise<WalletReceipt>;
}
