import { secp256k1 } from '@noble/curves/secp256k1.js';
import { keccak_256 } from '@noble/hashes/sha3.js';

import { bytesOf, hexOf } from '../../../../../backend/src/contract.ts';
import { fromBase64Url, toBase64Url } from '../../../shared/crypto/device-id.ts';
import { forget, remember } from '../../../shared/lib/storage.ts';
import { isZip, unzip, zipOne } from '../../../shared/lib/zip.ts';
import { ApiError, client } from '../../../shared/api/api.ts';
import { NURA_CHAIN } from '../data/chain.ts';
import { chainHex, type Eip1193Provider } from './wallet.ts';

/**
 * The browser wallet: a NuraChain wallet whose key this browser made and holds, for somebody with
 * no wallet app.
 *
 * The key is an ordinary secp256k1 secret, so it signs in exactly as any wallet does - the server's
 * challenge, `personal_sign`, the same recovery - and it is the same member as one who signed in
 * with an extension: the vault, stakes, the shop, gifts and markets are all there for it. The
 * provider below signs on chain too, asking its owner first, and reaches the chain through this
 * server's `/wallet` relay.
 *
 * The key lives in this browser only. Losing it loses the account, which is why settings offer it
 * as a file to keep (`sealWalletFile`) and the onboarding's wallet dialog takes that file back (`openWalletFile`).
 */

/** What the browser wallet announces itself as, and what the server is told signed in. */
export const BROWSER_WALLET_RDNS = 'app.baziche.wallet';

/** Named for what this wallet was first called; renaming it would lose every key already kept. */
const KEY = 'baziche.guest.key';

const FILE_KIND = 'baziche-wallet';

/** What a file written before the wallet was called a wallet says it is; still opened. */
const FILE_KIND_BEFORE = 'baziche-guest';

const FILE_VERSION = 1;

/** OWASP's floor for PBKDF2-HMAC-SHA256. A file is opened once; the wait is the point. */
const ITERATIONS = 600_000;

const SECRET_SHAPE = /^0x[0-9a-f]{64}$/;

const BROWSER_MARK = Symbol('browser-wallet');

export type WalletFileFailure = 'not-a-file' | 'wrong-password';

export class WalletFileError extends Error
{
    public readonly why: WalletFileFailure;

    constructor(why: WalletFileFailure)
    {
        super(why);
        this.why = why;
    }
}

const isSecret = (value: unknown): value is string => typeof value === 'string' && SECRET_SHAPE.test(value) && secp256k1.utils.isValidSecretKey(bytesOf(value));

/**
 * A private key as a wallet app exports it, made into the shape this browser keeps: with or without
 * its `0x`, in either case, with the spaces a copy brings. Null when it is not a key a wallet could hold.
 */
export function privateKeyOf(typed: string)
{
    const bare = typed.replace(/\s+/gu, '').toLowerCase().replace(/^0x/u, '');
    const secret = `0x${ bare }`;

    return isSecret(secret) ? secret : null;
}

export function browserAddress(secret: string)
{
    const point = secp256k1.getPublicKey(bytesOf(secret), false);

    return hexOf(keccak_256(point.slice(1)).slice(-20));
}

/** The key this browser holds for its wallet, if it has one. */
export function heldBrowserKey(): string | null
{
    try
    {
        const held = localStorage.getItem(KEY);

        return isSecret(held) ? held : null;
    }
    catch
    {
        return null;
    }
}

/** The key this browser holds, made the first time it is asked for. Null where nothing can be kept. */
export function browserKey(): string | null
{
    const held = heldBrowserKey();

    if (held !== null)
    {
        return held;
    }

    const minted = hexOf(secp256k1.utils.randomSecretKey());

    return remember(KEY, minted) ? minted : null;
}

export function keepBrowserKey(secret: string)
{
    return remember(KEY, secret);
}

export function forgetBrowserKey()
{
    forget(KEY);
}

const utf8 = (text: string) => new TextEncoder().encode(text);

/** EIP-191 `personal_sign`: what every wallet signs, so the server's `verifyMessage` reads it unchanged. */
export function signWithKey(secret: string, message: string)
{
    const body = message.startsWith('0x') && /^0x([0-9a-fA-F]{2})*$/.test(message) ? bytesOf(message) : utf8(message);
    const prefix = utf8(`\x19Ethereum Signed Message:\n${ body.length }`);
    const joined = new Uint8Array(prefix.length + body.length);

    joined.set(prefix);
    joined.set(body, prefix.length);

    const signature = secp256k1.Signature.fromBytes(secp256k1.sign(keccak_256(joined), bytesOf(secret), { prehash: false, format: 'recovered' }), 'recovered');
    const out = new Uint8Array(65);

    out.set(signature.toBytes('compact'));
    out[64] = 27 + (signature.recovery ?? 0);

    return hexOf(out);
}

/** EIP-1193's codes, which `failureOf` reads: not this account, not done here, not this chain, no NURA. */
const NOT_YOURS = 4100;
const UNSUPPORTED = 4200;
const OTHER_CHAIN = 4902;
export const NO_FUNDS = -32000;
const BAD_ASK = -32602;

const refusal = (code: number, message: string) => Object.assign(new Error(message), { code });

const CHAIN_ID = Number(NURA_CHAIN.chainId);

const CHAIN_HEX = chainHex(CHAIN_ID);

type Hex = `0x${ string }`;

/** A chain id as a wallet method may carry it, hex or decimal, as a number; NaN for anything else. */
const chainOf = (value: unknown) =>
{
    try
    {
        return typeof value === 'string' || typeof value === 'number' ? Number(BigInt(value)) : Number.NaN;
    }
    catch
    {
        return Number.NaN;
    }
};

const isHex = (value: unknown): value is Hex => typeof value === 'string' && /^0x[0-9a-fA-F]*$/.test(value);

/** A quantity as a wallet call carries it (hex or decimal), as the decimal string the relay takes. */
const decimal = (value: unknown) =>
{
    if (value === undefined || value === null || value === '')
    {
        return undefined;
    }
    try
    {
        return BigInt(value as string).toString();
    }
    catch
    {
        throw refusal(BAD_ASK, 'That amount is not a number.');
    }
};

/**
 * The signer, loaded the first time a transaction is asked for: viem's signing is the one part of
 * a wallet a sign-in never needs, so nobody who only plays pays for it in the first chunk.
 */
const signerOf = async (secret: string) => (await import('viem/accounts')).privateKeyToAccount(secret as Hex);

type TypedData = Parameters<Awaited<ReturnType<typeof signerOf>>['signTypedData']>[0];

/** The relay's "not enough Diamonds" as the error every wallet gives for it. */
const fromRelay = (error: unknown) => error instanceof ApiError && error.code === 'no-funds'
    ? refusal(NO_FUNDS, 'There aren’t enough Diamonds in this wallet for this and its network fee.')
    : error;

/**
 * The browser wallet: an EIP-1193 provider over the key, doing what a wallet extension does.
 *
 * It signs in with `personal_sign` exactly as any wallet does, and signs transactions and typed
 * data on NuraChain. It has no node of its own, so it reads what a signature needs (the nonce, the
 * gas, the price) and broadcasts what it signed through this server's `/wallet` relay, which never
 * sees the key.
 *
 * It never asks its owner anything. The wallet is how the account works underneath, not something
 * its owner operates: what the app asks of it - a sign-in, a stake, a purchase - was already the
 * owner's choice on the screen that asked, so it signs at once, the way a server-side account would.
 */
export function browserWalletProvider(secret: string): Eip1193Provider
{
    const address = browserAddress(secret);

    const mine = (signer: unknown) =>
    {
        if (typeof signer !== 'string' || signer.toLowerCase() !== address)
        {
            throw refusal(NOT_YOURS, 'That is not this wallet’s address.');
        }
    };

    const send = async (call: Record<string, unknown>) =>
    {
        mine(call.from);

        const data = call.data ?? '0x';

        if (typeof call.to !== 'string' || !isHex(data))
        {
            throw refusal(BAD_ASK, 'That is not a transaction.');
        }

        const value = decimal(call.value);
        const gasPrice = decimal(call.gasPrice);

        try
        {
            const prepared = await client.wallet.prepare({
                input: { from: address, to: call.to, data, ...(value === undefined ? {} : { value }), ...(gasPrice === undefined ? {} : { gasPrice }) }
            });
            const raw = await (await signerOf(secret)).signTransaction({
                type: 'legacy',
                chainId: prepared.chainId,
                nonce: prepared.nonce,
                gas: BigInt(prepared.gas),
                gasPrice: BigInt(prepared.gasPrice),
                to: call.to as Hex,
                data,
                value: BigInt(value ?? '0')
            });

            return (await client.wallet.send({ input: { raw } })).hash;
        }
        catch (error)
        {
            throw fromRelay(error);
        }
    };

    const signTyped = async (signer: unknown, text: unknown) =>
    {
        mine(signer);

        let typed: { domain?: Record<string, unknown>; types?: Record<string, unknown>; primaryType?: unknown; message?: Record<string, unknown> };
        try
        {
            typed = JSON.parse(String(text)) as typeof typed;
        }
        catch
        {
            throw refusal(BAD_ASK, 'That is not typed data.');
        }

        // viem derives the domain's own type from the domain; handed in as well, it is refused.
        const types = Object.fromEntries(Object.entries(typed.types ?? {}).filter(([name]) => name !== 'EIP712Domain'));

        return (await signerOf(secret)).signTypedData({
            domain: typed.domain ?? {},
            types,
            primaryType: String(typed.primaryType),
            message: typed.message ?? {}
        } as TypedData);
    };

    const provider: Eip1193Provider = {
        async request({ method, params })
        {
            const list = (params ?? []) as unknown[];

            switch (method)
            {
                case 'eth_requestAccounts':
                case 'eth_accounts':
                    return [address];
                case 'eth_chainId':
                    return CHAIN_HEX;
                case 'wallet_switchEthereumChain':
                case 'wallet_addEthereumChain':
                    if (chainOf((list[0] as { chainId?: unknown } | undefined)?.chainId) !== CHAIN_ID)
                    {
                        throw refusal(OTHER_CHAIN, `This wallet is on ${ NURA_CHAIN.name } only.`);
                    }
                    return null;
                case 'personal_sign':
                {
                    const [message, signer] = list;

                    mine(signer);
                    if (typeof message !== 'string')
                    {
                        throw refusal(BAD_ASK, 'That is not a message.');
                    }
                    return signWithKey(secret, message);
                }
                case 'eth_sendTransaction':
                    return send((list[0] ?? {}) as Record<string, unknown>);
                case 'eth_signTypedData_v4':
                    return signTyped(list[0], list[1]);
                case 'eth_getTransactionReceipt':
                {
                    const hash = list[0];

                    if (!isHex(hash))
                    {
                        throw refusal(BAD_ASK, 'That is not a transaction hash.');
                    }
                    const { state } = await client.wallet.receipt({ params: { hash } });
                    return state === 'pending' ? null : { transactionHash: hash, status: state === 'landed' ? '0x1' : '0x0' };
                }
                case 'wallet_getPermissions':
                    return [{ parentCapability: 'eth_accounts' }];
                default:
                    throw refusal(UNSUPPORTED, `The browser wallet does not do ${ method }.`);
            }
        }
    };

    return Object.assign(provider, { [BROWSER_MARK]: true });
}

/** Whether a provider is this browser's own wallet, which the wallet store tells apart from any extension's. */
export function isBrowserWallet(provider: Eip1193Provider | null)
{
    return provider !== null && Reflect.get(provider, BROWSER_MARK) === true;
}

interface WalletFile
{
    kind: typeof FILE_KIND | typeof FILE_KIND_BEFORE;
    version: typeof FILE_VERSION;
    address: string;
    kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string };
    cipher: { name: 'AES-GCM'; iv: string; data: string };
}

const aesKey = async (password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) =>
{
    const base = await crypto.subtle.importKey('raw', utf8(password), 'PBKDF2', false, ['deriveKey']);

    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
};

/**
 * The wallet's key as a file, locked with a password.
 *
 * The address travels in the clear so a person with three files can tell them apart, and it is
 * also the additional data of the seal: a file whose address was edited does not open.
 */
export async function sealWalletFile(secret: string, password: string)
{
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const address = browserAddress(secret);
    const key = await aesKey(password, salt, ITERATIONS);
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8(address) }, key, bytesOf(secret)));

    const file: WalletFile = {
        kind: FILE_KIND,
        version: FILE_VERSION,
        address,
        kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS, salt: toBase64Url(salt) },
        cipher: { name: 'AES-GCM', iv: toBase64Url(iv), data: toBase64Url(data) }
    };

    return JSON.stringify(file, null, 2);
}

const fileOf = (text: string) =>
{
    let parsed: unknown;

    try
    {
        parsed = JSON.parse(text);
    }
    catch
    {
        throw new WalletFileError('not-a-file');
    }

    const file = parsed as Partial<WalletFile> | null;
    const iterations = file?.kdf?.iterations;

    if (
        (file?.kind !== FILE_KIND && file?.kind !== FILE_KIND_BEFORE) || file.version !== FILE_VERSION || typeof file.address !== 'string'
        || typeof file.kdf?.salt !== 'string' || typeof iterations !== 'number' || !Number.isSafeInteger(iterations) || iterations < 100_000 || iterations > 10_000_000
        || typeof file.cipher?.iv !== 'string' || typeof file.cipher.data !== 'string'
    )
    {
        throw new WalletFileError('not-a-file');
    }

    return file as WalletFile;
};

/** The address a file holds, without its password, to show before asking for one. */
export function walletFileAddress(text: string)
{
    try
    {
        return fileOf(text).address;
    }
    catch
    {
        return null;
    }
}

/** The key inside a file `sealWalletFile` wrote. Throws `WalletFileError` for anything else. */
export async function openWalletFile(text: string, password: string)
{
    const file = fileOf(text);

    let opened: Uint8Array;

    try
    {
        const key = await aesKey(password, fromBase64Url(file.kdf.salt) as Uint8Array<ArrayBuffer>, file.kdf.iterations);

        opened = new Uint8Array(await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: fromBase64Url(file.cipher.iv) as Uint8Array<ArrayBuffer>, additionalData: utf8(file.address) },
            key,
            fromBase64Url(file.cipher.data) as Uint8Array<ArrayBuffer>
        ));
    }
    catch
    {
        throw new WalletFileError('wrong-password');
    }

    const secret = hexOf(opened);

    if (!isSecret(secret) || browserAddress(secret) !== file.address.toLowerCase())
    {
        throw new WalletFileError('not-a-file');
    }

    return secret;
}

/** What the account file's archive calls the wallet file inside it. */
const ARCHIVED = 'baziche-wallet.json';

/** A file name a person can find again: the product, the word account, and the address's end. */
export function walletFileName(secret: string)
{
    return `baziche-account-${ browserAddress(secret).slice(-6) }.zip`;
}

/**
 * The account file a person downloads: a ZIP holding the sealed wallet file, so it travels as one
 * archive, the way a person expects a backup to.
 */
export async function sealAccountFile(secret: string, password: string)
{
    return zipOne(ARCHIVED, new TextEncoder().encode(await sealWalletFile(secret, password)));
}

/**
 * The sealed wallet file's text from what a person chose: the one JSON file in an account file's
 * archive, or a wallet file exported before the archive, as it is. Empty for anything else, which
 * `walletFileAddress` then refuses.
 */
export async function walletFileText(chosen: Uint8Array)
{
    if (!isZip(chosen))
    {
        return new TextDecoder().decode(chosen);
    }

    const inside = (await unzip(chosen))?.filter((file) => file.name.toLowerCase().endsWith('.json')) ?? [];

    return inside.length === 1 ? new TextDecoder().decode(inside[0]!.data) : '';
}
