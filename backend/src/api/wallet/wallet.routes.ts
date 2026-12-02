import { BadRequestError } from '@azerothjs/http';
import { feature } from '@azerothjs/http/api';
import type { SessionGuard } from '../../core/http/auth.ts';
import { walletHash, walletPrepared, walletPrepareInput, walletReceipt, walletSendInput, walletSent } from './wallet.schema.ts';
import type { WalletPort } from './wallet.types.ts';

/**
 * Wallet: the chain for a wallet that lives in the browser. Behind the session, so it is a relay for
 * the people signed in here and nobody else.
 */
export function walletRoutes(ports: { wallet: WalletPort }, session: SessionGuard)
{
    return {
        wallet: feature('/wallet', [session], (routes) => ({
            prepare: routes.post('/prepare', { input: walletPrepareInput, output: walletPrepared }, (context) => ports.wallet.prepare(context.input)),

            send: routes.post('/send', { input: walletSendInput, output: walletSent }, (context) => ports.wallet.send(context.input)),

            receipt: routes.get('/receipts/:hash', { output: walletReceipt }, (context) =>
            {
                if (!walletHash.safeParse(context.params.hash).ok)
                {
                    throw new BadRequestError('That is not a transaction hash.');
                }
                return ports.wallet.receipt(context.params.hash);
            })
        }))
    };
}
