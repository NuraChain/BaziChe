import { HttpError } from '@azerothjs/http';
import {
    BaseError,
    InsufficientFundsError,
    NonceTooLowError,
    TransactionReceiptNotFoundError,
    type Address,
    type Hex,
    type PublicClient
} from 'viem';

import { boundedClient, reached } from '../../core/chain/rpc.ts';
import { WALLET_REFUSALS, type WalletRefusal } from './wallet.refusals.ts';
import type { WalletPort, WalletPrepared, WalletPrepareInput } from './wallet.types.ts';

export interface WalletPortDeps
{
    rpcUrl: string;

    /** The DECIMAL EIP-155 id, as `NURA_CHAIN_ID` holds it. */
    chainId: string;

    /** A spec's stand-in for the chain; the real one is built from `rpcUrl`. */
    client?: Pick<PublicClient, 'getBalance' | 'getGasPrice' | 'getTransactionCount' | 'estimateGas' | 'sendRawTransaction' | 'getTransactionReceipt'>;
}

/** Room above the estimate, because the state an estimate ran against can move before the block. */
const HEADROOM = (gas: bigint) => gas + gas / 5n;

const quantity = (value: string | undefined) => value === undefined ? 0n : BigInt(value);

const refusal = (word: WalletRefusal, message: string) => new HttpError(WALLET_REFUSALS[word], message, { code: word, expose: true });

const short = () => refusal('no-funds', 'There is not enough NURA in this wallet for this and its network fee.');

const lacksFunds = (error: unknown) => error instanceof BaseError && error.walk((cause) => cause instanceof InsufficientFundsError) !== null;

export function createWalletPort(deps: WalletPortDeps): WalletPort
{
    const chainId = Number.parseInt(deps.chainId, 10);
    const configured = deps.rpcUrl !== '' && Number.isSafeInteger(chainId) && chainId > 0;

    const chain = () =>
    {
        if (!configured)
        {
            throw refusal('chain-off', 'The blockchain is not set up on this server.');
        }
        return deps.client ?? boundedClient(deps.rpcUrl);
    };

    return {
        async prepare(input: WalletPrepareInput): Promise<WalletPrepared>
        {
            const client = chain();
            const from = input.from as Address;
            const value = quantity(input.value);

            const [nonce, balance, gasPrice] = await reached(Promise.all([
                client.getTransactionCount({ address: from, blockTag: 'pending' }),
                client.getBalance({ address: from }),
                input.gasPrice === undefined ? client.getGasPrice() : Promise.resolve(quantity(input.gasPrice))
            ]));

            let gas: bigint;
            try
            {
                gas = HEADROOM(await reached(client.estimateGas({ account: from, to: input.to as Address, data: input.data as Hex, value })));
            }
            catch (error)
            {
                throw lacksFunds(error) ? short() : error;
            }

            if (balance < value + gas * gasPrice)
            {
                throw short();
            }

            return { chainId, nonce, gas: gas.toString(), gasPrice: gasPrice.toString() };
        },

        async send(input)
        {
            const client = chain();

            try
            {
                return { hash: await reached(client.sendRawTransaction({ serializedTransaction: input.raw as Hex })) };
            }
            catch (error)
            {
                if (lacksFunds(error))
                {
                    throw short();
                }
                if (error instanceof BaseError && error.walk((cause) => cause instanceof NonceTooLowError) !== null)
                {
                    throw refusal('nonce', 'Another transaction from this wallet went first. Try again.');
                }
                throw error;
            }
        },

        async receipt(hash)
        {
            const client = chain();

            try
            {
                const found = await reached(client.getTransactionReceipt({ hash: hash as Hex }));
                return { state: found.status === 'success' ? 'landed' : 'reverted' };
            }
            catch (error)
            {
                if (error instanceof BaseError && error.walk((cause) => cause instanceof TransactionReceiptNotFoundError) !== null)
                {
                    return { state: 'pending' };
                }
                throw error;
            }
        }
    };
}
