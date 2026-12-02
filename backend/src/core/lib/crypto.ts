import { createHash, randomBytes } from 'node:crypto';

import { hmacSha256, isAddress, keccak, normalizeAddress } from './hash.ts';

export { hmacSha256, isAddress, keccak, normalizeAddress };

/**
 * Server-side primitives. Small on purpose - everything here is either a one-liner over
 * `node:crypto` or a decision that deserves to be written down once.
 */

/**
 * A bearer token: 256 bits of randomness, url-safe.
 *
 * `randomBytes` and not `Math.random`, which is seeded, predictable and in this codebase
 * deliberately so - `lib/random.ts` exists to make the mock data reproducible. A token minted
 * from a reproducible generator is a token anyone can reproduce.
 */
export function mintToken()
{
    return randomBytes(32).toString('base64url');
}

/** A nonce: 128 bits, hex, unpredictable. Same reasoning as above. */
export function mintNonce()
{
    return randomBytes(16).toString('hex');
}

/**
 * The form a secret is stored in.
 *
 * Plain SHA-256 rather than a password hash, and the difference matters: a 256-bit random token
 * has no guessable structure, so the slow hashing that defends a human-chosen password buys
 * nothing here and costs a round trip's latency on every single request. What this does buy is
 * that a leaked database cannot be replayed as a set of live sessions.
 */
export function hashToken(token: string)
{
    return createHash('sha256').update(token).digest('hex');
}
