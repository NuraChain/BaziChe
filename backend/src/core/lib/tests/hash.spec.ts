import { createHmac, randomBytes } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { hmacSha256 } from '../hash.ts';

/**
 * The browser-safe HMAC answers exactly what `node:crypto` did: the server and the browser check
 * the same fair-dealing commitments with it, so one byte of difference is a proof that fails.
 */
describe('hmacSha256', () =>
{
    it('matches node:crypto for keys and messages of every length', () =>
    {
        for (const [keyLength, messageLength] of [[0, 0], [1, 1], [32, 64], [64, 0], [65, 300], [200, 1000]])
        {
            const key = new Uint8Array(randomBytes(keyLength));
            const message = new Uint8Array(randomBytes(messageLength));

            expect(hmacSha256(key, message)).toEqual(new Uint8Array(createHmac('sha256', key).update(message).digest()));
        }
    });
});
