import { HttpError } from '@azerothjs/http';
import { InsufficientFundsError, TransactionReceiptNotFoundError } from 'viem';
import { describe, expect, it } from 'vitest';

import { createWalletPort, type WalletPortDeps } from '../wallet.port.ts';

/**
 * The relay a browser wallet signs through: what it reads for a signature, what it broadcasts, and
 * what it says about a transaction afterwards. The chain is a stand-in; nothing here signs.
 */

const FROM = '0x00000000000000000000000000000000000000aa';
const TO = '0x00000000000000000000000000000000000000bb';

type Client = NonNullable<WalletPortDeps['client']>;

function chain(overrides: Partial<Record<keyof Client, unknown>> = {}): Client
{
    return {
        getTransactionCount: () => Promise.resolve(7),
        getBalance: () => Promise.resolve(10n ** 18n),
        getGasPrice: () => Promise.resolve(2_000_000_000n),
        estimateGas: () => Promise.resolve(100_000n),
        sendRawTransaction: () => Promise.resolve('0xfeed'),
        getTransactionReceipt: () => Promise.resolve({ status: 'success' }),
        ...overrides
    } as unknown as Client;
}

const port = (client: Client, rpcUrl = 'http://chain.test') => createWalletPort({ rpcUrl, chainId: '1020', client });

const refusal = async (asked: Promise<unknown>) =>
{
    try
    {
        await asked;
    }
    catch (error)
    {
        return error instanceof HttpError ? { status: error.status, code: error.code } : error;
    }
    return null;
};

describe('the wallet a browser holds, reaching the chain through this server', () =>
{
    it('is told the nonce, the chain, the price and a gas limit with room above the estimate', async () =>
    {
        expect(await port(chain()).prepare({ from: FROM, to: TO, data: '0x', value: '5' })).toEqual({
            chainId: 1020,
            nonce: 7,
            gas: '120000',
            gasPrice: '2000000000'
        });
    });

    it('keeps the gas price the server composed the call with', async () =>
    {
        expect((await port(chain()).prepare({ from: FROM, to: TO, data: '0x', gasPrice: '9' })).gasPrice).toBe('9');
    });

    it('says there is not enough NURA before anything is signed', async () =>
    {
        const poor = chain({ getBalance: () => Promise.resolve(1n) });

        expect(await refusal(port(poor).prepare({ from: FROM, to: TO, data: '0x' }))).toEqual({ status: 409, code: 'no-funds' });
    });

    it('says the same when the node refuses the estimate for want of funds', async () =>
    {
        const refusing = chain({ estimateGas: () => Promise.reject(new InsufficientFundsError()) });

        expect(await refusal(port(refusing).prepare({ from: FROM, to: TO, data: '0x' }))).toEqual({ status: 409, code: 'no-funds' });
    });

    it('broadcasts what was signed and answers with its hash', async () =>
    {
        expect(await port(chain()).send({ raw: '0x01020304' })).toEqual({ hash: '0xfeed' });
    });

    it('tells a transaction still waiting from one that landed and one that reverted', async () =>
    {
        const hash = `0x${ 'ab'.repeat(32) }`;
        const waiting = chain({ getTransactionReceipt: () => Promise.reject(new TransactionReceiptNotFoundError({ hash: hash as `0x${ string }` })) });

        expect(await port(waiting).receipt(hash)).toEqual({ state: 'pending' });
        expect(await port(chain()).receipt(hash)).toEqual({ state: 'landed' });
        expect(await port(chain({ getTransactionReceipt: () => Promise.resolve({ status: 'reverted' }) })).receipt(hash)).toEqual({ state: 'reverted' });
    });

    it('is off, saying so, on a server with no chain', async () =>
    {
        expect(await refusal(port(chain(), '').prepare({ from: FROM, to: TO, data: '0x' }))).toEqual({ status: 503, code: 'chain-off' });
    });
});
