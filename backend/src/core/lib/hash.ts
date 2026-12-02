import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { keccak256 } from 'viem';

/**
 * The hashing the browser shares with the server, through the contract: no `node:crypto`, which
 * vite stubs in the client so that touching it throws while the page loads. crypto.ts keeps what
 * only the server does (tokens, nonces) and re-exports these.
 */

export function hmacSha256(key: Uint8Array, message: Uint8Array)
{
    return hmac(sha256, key, message);
}

export function keccak(data: Uint8Array)
{
    return keccak256(data, 'bytes');
}

/**
 * An address in the one form this server stores and compares.
 *
 * Every address is lowercased at the boundary. EIP-55 checksum casing is a DISPLAY concern and a
 * transport accident - providers disagree about which they hand back - so comparing raw strings
 * is how one person ends up with two accounts. The `citext` columns and their CHECK constraints
 * enforce the same rule one layer down.
 */
export function normalizeAddress(address: string)
{
    return address.trim().toLowerCase();
}

const ADDRESS = /^0x[0-9a-f]{40}$/;

export function isAddress(address: string)
{
    return ADDRESS.test(normalizeAddress(address));
}
