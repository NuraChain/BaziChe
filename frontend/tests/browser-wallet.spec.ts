import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { parseTransaction, recoverTransactionAddress, verifyTypedData, type TransactionSerialized } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

import { signInText, verifySignature } from '../../backend/src/contract.ts';
import {
    WalletFileError,
    forgetBrowserKey,
    browserAddress,
    walletFileAddress,
    browserKey,
    browserWalletProvider,
    heldBrowserKey,
    isBrowserWallet,
    openWalletFile,
    sealAccountFile,
    sealWalletFile,
    walletFileName,
    walletFileText,
    signWithKey
} from '../src/features/wallet/lib/browser-wallet.ts';
import { ApiError } from '../src/shared/api/api.ts';
import { NURA_CHAIN } from '../src/features/wallet/data/chain.ts';
import { chainHex, failureOf, personalSign, sendTransaction, signTypedData } from '../src/features/wallet/lib/wallet.ts';
import { memoryStorage } from './memory-storage.ts';
import { isZip, unzip, zipOne } from '../src/shared/lib/zip.ts';

/** The server's `/wallet` relay; the browser wallet reaches the chain through nothing else. */
const relay = vi.hoisted(() => ({ prepare: vi.fn(), send: vi.fn(), receipt: vi.fn() }));

vi.mock('../src/shared/api/api.ts', async () =>
{
    const { ApiError } = await import('@azerothjs/http/api/shared');

    return { ApiError, client: { wallet: relay } };
});

const OTHER = '0x00000000000000000000000000000000000000bb';
const HASH = `0x${ 'cd'.repeat(32) }`;

const SECRET = '0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a';
const storage = memoryStorage();

describe('the browser wallet’s key', () =>
{
    beforeEach(() =>
    {
        storage.fresh();
        forgetBrowserKey();
    });

    afterEach(() => storage.restore());

    it('is the address a wallet holding the same key would be', () =>
    {
        expect(browserAddress(SECRET)).toBe(privateKeyToAccount(SECRET).address.toLowerCase());
    });

    it('signs exactly what a wallet signs, so the server reads it as a wallet', async () =>
    {
        const message = signInText('baziche.test', 'nonce-1', 'device-id-0123456789ab');
        const ours = signWithKey(SECRET, message);

        expect(ours).toBe(await privateKeyToAccount(SECRET).signMessage({ message }));
        await expect(verifySignature({ address: browserAddress(SECRET), message, signature: ours })).resolves.toEqual({ ok: true, attestation: 'wallet' });
    });

    it('is made once and kept, and the same key comes back after', () =>
    {
        expect(heldBrowserKey()).toBeNull();

        const made = browserKey();

        expect(made).toMatch(/^0x[0-9a-f]{64}$/);
        expect(browserKey()).toBe(made);
        expect(heldBrowserKey()).toBe(made);
    });
});

describe('the browser wallet', () =>
{
    beforeEach(() =>
    {
        relay.prepare.mockReset().mockResolvedValue({ chainId: Number(NURA_CHAIN.chainId), nonce: 3, gas: '50000', gasPrice: '1000000000' });
        relay.send.mockReset().mockResolvedValue({ hash: HASH });
        relay.receipt.mockReset().mockResolvedValue({ state: 'landed' });
    });

    it('answers the sign-in with its address and signature', async () =>
    {
        const provider = browserWalletProvider(SECRET);
        const address = browserAddress(SECRET);

        expect(isBrowserWallet(provider)).toBe(true);
        await expect(provider.request({ method: 'eth_requestAccounts' })).resolves.toEqual([address]);
        await expect(personalSign(provider, address, 'hello')).resolves.toBe(signWithKey(SECRET, 'hello'));
    });

    it('is on NuraChain, and only there', async () =>
    {
        const provider = browserWalletProvider(SECRET);

        await expect(provider.request({ method: 'eth_chainId' })).resolves.toBe(chainHex(Number(NURA_CHAIN.chainId)));
        await expect(provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: chainHex(Number(NURA_CHAIN.chainId)) }] })).resolves.toBeNull();

        const elsewhere = await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x1' }] }).catch((error: unknown) => error);

        expect(failureOf(elsewhere)).toBe('chain');
    });

    it('signs a transaction at once, without asking, as this address, and broadcasts it through the server', async () =>
    {
        const provider = browserWalletProvider(SECRET);
        const address = browserAddress(SECRET);

        await expect(sendTransaction(provider, address, OTHER, '0xabcd', { value: '0x10' })).resolves.toBe(HASH);

        expect(relay.prepare).toHaveBeenCalledWith({ input: { from: address, to: OTHER, data: '0xabcd', value: '16' } });

        const raw = relay.send.mock.calls[0][0].input.raw as `0x${ string }`;
        const signed = parseTransaction(raw);

        expect(signed).toMatchObject({ to: OTHER, data: '0xabcd', value: 16n, nonce: 3, gas: 50000n, chainId: Number(NURA_CHAIN.chainId) });
        expect((await recoverTransactionAddress({ serializedTransaction: raw as TransactionSerialized })).toLowerCase()).toBe(address);
    });

    it('signs typed data at once, as this address', async () =>
    {
        const provider = browserWalletProvider(SECRET);
        const address = browserAddress(SECRET);
        const typed = {
            types: {
                EIP712Domain: [{ name: 'name', type: 'string' }, { name: 'chainId', type: 'uint256' }],
                Permit: [{ name: 'owner', type: 'address' }, { name: 'value', type: 'uint256' }]
            },
            primaryType: 'Permit',
            domain: { name: 'Baziche', chainId: Number(NURA_CHAIN.chainId) },
            message: { owner: address, value: '5' }
        } as const;

        const signature = await signTypedData(provider, address, JSON.stringify(typed));
        const { EIP712Domain: _domain, ...types } = typed.types;

        await expect(verifyTypedData({ address: address as `0x${ string }`, domain: typed.domain, types, primaryType: 'Permit', message: { owner: address as `0x${ string }`, value: 5n }, signature: signature as `0x${ string }` })).resolves.toBe(true);
    });

    it('says plainly when the wallet holds too little NURA', async () =>
    {
        relay.prepare.mockRejectedValue(new ApiError(409, 'no-funds', 'not enough', null));

        const provider = browserWalletProvider(SECRET);
        const sent = await sendTransaction(provider, browserAddress(SECRET), OTHER, '0x').catch((error: unknown) => error);

        expect(failureOf(sent)).toBe('funds');
        expect(relay.send).not.toHaveBeenCalled();
    });

    it('reads a transaction’s receipt through the server', async () =>
    {
        const provider = browserWalletProvider(SECRET);

        await expect(provider.request({ method: 'eth_getTransactionReceipt', params: [HASH] })).resolves.toMatchObject({ status: '0x1' });

        relay.receipt.mockResolvedValue({ state: 'pending' });
        await expect(provider.request({ method: 'eth_getTransactionReceipt', params: [HASH] })).resolves.toBeNull();
    });

    it('will not sign for an address that is not its own', async () =>
    {
        const provider = browserWalletProvider(SECRET);
        const refused = await personalSign(provider, '0x0000000000000000000000000000000000000001', 'hi').catch((error: unknown) => error);

        expect(failureOf(refused)).toBe('unauthorized');
    });
});

describe('the wallet file', () =>
{
    it('travels as a zip account file named for its address, and opens from it with its password', async () =>
    {
        const archive = await sealAccountFile(SECRET, 'correct horse');
        const inside = await unzip(archive);
        const text = await walletFileText(archive);

        expect(isZip(archive)).toBe(true);
        expect(inside?.map((file) => file.name)).toEqual(['baziche-wallet.json']);
        expect(walletFileName(SECRET)).toBe(`baziche-account-${ browserAddress(SECRET).slice(-6) }.zip`);
        expect(walletFileAddress(text)).toBe(browserAddress(SECRET));
        await expect(openWalletFile(text, 'correct horse')).resolves.toBe(SECRET);
    }, 30_000);

    it('still reads a wallet file exported before the archive, and nothing from an archive without one', async () =>
    {
        const file = await sealWalletFile(SECRET, 'correct horse');

        expect(await walletFileText(new TextEncoder().encode(file))).toBe(file);
        expect(await walletFileText(zipOne('photo.png', new Uint8Array([1, 2, 3])))).toBe('');
    }, 30_000);

    it('opens with its password and gives back the same key', async () =>
    {
        const file = await sealWalletFile(SECRET, 'correct horse');

        expect(file).not.toContain(SECRET.slice(2));
        expect(walletFileAddress(file)).toBe(browserAddress(SECRET));
        await expect(openWalletFile(file, 'correct horse')).resolves.toBe(SECRET);
    }, 30_000);

    it('does not open with another password', async () =>
    {
        const file = await sealWalletFile(SECRET, 'correct horse');

        await expect(openWalletFile(file, 'wrong horse')).rejects.toEqual(new WalletFileError('wrong-password'));
    }, 30_000);

    it('does not open once its address was changed', async () =>
    {
        const file = JSON.parse(await sealWalletFile(SECRET, 'pw-123456')) as { address: string };

        file.address = '0x0000000000000000000000000000000000000001';

        await expect(openWalletFile(JSON.stringify(file), 'pw-123456')).rejects.toBeInstanceOf(WalletFileError);
    }, 30_000);

    it('says a file that is not one is not one', async () =>
    {
        expect(walletFileAddress('{"kind":"other"}')).toBeNull();
        await expect(openWalletFile('not json', 'x')).rejects.toEqual(new WalletFileError('not-a-file'));
    });
});
