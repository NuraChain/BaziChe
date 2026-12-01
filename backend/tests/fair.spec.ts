import 'reflect-metadata';

import { createHmac } from 'node:crypto';

import { describe, expect, it } from 'vitest';
import { keccak256, toHex, type Hex } from 'viem';

import { OPENING, bytesOf, hexOf, seedOf, stakeDraws, stakeMatchId } from '../src/engines/shared/fair.ts';
import { ENGINES } from '../src/api/matches/matches.service.ts';
import { hmacSha256, keccak } from '../src/core/lib/crypto.ts';

const SECRETS = [`0x${ '11'.repeat(32) }`, `0x${ '22'.repeat(32) }`];

const SIGNATURES = [`0x${ 'aa'.repeat(65) }`, `0x${ 'bb'.repeat(65) }`];

const seed = seedOf(keccak, SECRETS, SIGNATURES);

const MATCH = { id: 'existing-match', game: 'backgammon' };

const word = (key: Uint8Array, label: string) => createHmac('sha256', key).update(label).digest().readUInt32BE(0);

const oracle = (key: Uint8Array, rev: number, index: number, sides: number) =>
{
    const ceiling = 2 ** 32 - (2 ** 32 % sides);

    for (let round = 0; ; round += 1)
    {
        const value = word(key, JSON.stringify(['baziche', 'stake-v2', MATCH.game, MATCH.id, rev, index, round]));

        if (value < ceiling)
        {
            return (value % sides) + 1;
        }
    }
};

describe('the seed of a game played for NURA', () =>
{
    it('hashes the protocol, secrets and signatures in seat order', () =>
    {
        expect(hexOf(seed)).toBe(keccak256(toHex(JSON.stringify(['baziche', 'stake-v2', SECRETS, SIGNATURES]))));
    });

    it('changes with any one of them, and with their order', () =>
    {
        const others = [
            seedOf(keccak, [SECRETS[1], SECRETS[0]], SIGNATURES),
            seedOf(keccak, SECRETS, [SIGNATURES[1], SIGNATURES[0]]),
            seedOf(keccak, [`0x${ '12'.repeat(32) }`, SECRETS[1]], SIGNATURES),
            seedOf(keccak, SECRETS, [SIGNATURES[0], `0x${ 'bc'.repeat(65) }`])
        ].map(hexOf);

        expect(new Set([hexOf(seed), ...others]).size).toBe(5);
    });

    it('reads hex with or without its prefix and gives it back with one', () =>
    {
        expect(hexOf(bytesOf('0x00ff10'))).toBe('0x00ff10');
        expect(hexOf(bytesOf('00FF10'))).toBe('0x00ff10');
    });
});

describe('a draw from the seed', () =>
{
    it('pins the version 2 identity, key and bounded draws to a fixed encoding', () =>
    {
        const game = 'poker';
        const id = stakeMatchId(keccak, game, SECRETS.map((secret, index) => ({
            commitment: keccak256(secret as Hex),
            nonce: `0x${ (0xc1 + index).toString(16).repeat(32) }`
        })));
        const key = seedOf(keccak, SECRETS, SIGNATURES);
        const { draws } = stakeDraws(hmacSha256, key, OPENING, { game, id });

        expect(id).toBe('3eaaf597-fded-8376-9fb0-9243ea52ab20');
        expect([...key]).toEqual([
            193, 80, 4, 157, 44, 136, 52, 62, 235, 160, 149, 196, 74, 251, 185, 250,
            92, 16, 220, 115, 157, 226, 19, 93, 26, 205, 67, 135, 139, 227, 123, 226
        ]);
        expect([9, 52, 51, 50, 49, 48, 47, 46].map(draws.die)).toEqual([7, 9, 30, 31, 11, 16, 8, 19]);
    });

    it('takes the first 32 bits of the match-scoped HMAC-SHA256 message', () =>
    {
        for (const sides of [2, 6, 13, 36, 52])
        {
            const { draws } = stakeDraws(hmacSha256, seed, 7, MATCH);

            for (let index = 0; index < 40; index += 1)
            {
                expect(draws.die(sides)).toBe(oracle(seed, 7, index, sides));
            }
        }
    });

    it('counts its draws within one action, and starts again at the next', () =>
    {
        const first = stakeDraws(hmacSha256, seed, 3, MATCH).draws;
        const again = stakeDraws(hmacSha256, seed, 3, MATCH).draws;
        const next = stakeDraws(hmacSha256, seed, 4, MATCH).draws;
        const faces = Array.from({ length: 20 }, () => first.die(6));

        expect(Array.from({ length: 20 }, () => again.die(6))).toEqual(faces);
        expect(Array.from({ length: 20 }, () => next.die(6))).not.toEqual(faces);
        expect(faces).toEqual(faces.map((_, index) => oracle(seed, 3, index, 6)));
    });

    it('draws again rather than read a number that would favour the low faces', () =>
    {
        const asked: string[] = [];
        const topped = (key: Uint8Array, message: Uint8Array) =>
        {
            asked.push(new TextDecoder().decode(message));

            return asked.length === 1 ? new Uint8Array(32).fill(0xff) : hmacSha256(key, message);
        };

        const has = (attempt: number) => JSON.stringify(['baziche', 'stake-v2', MATCH.game, MATCH.id, 1, 0, attempt]);

        expect(stakeDraws(topped, seed, 1, MATCH).draws.die(6)).toBe((word(seed, has(1)) % 6) + 1);
        expect(asked).toEqual([has(0), has(1)]);
    });

    it('handles a single possible result and rejects an empty range', () =>
    {
        const { draws } = stakeDraws(hmacSha256, seed, 1, MATCH);

        expect(draws.die(1)).toBe(1);
        expect(() => draws.die(0)).toThrow(RangeError);
    });

    it('lands on every face about as often as any other', () =>
    {
        const counts = [0, 0, 0, 0, 0, 0];
        const dice = stakeDraws(hmacSha256, seed, 9, MATCH).draws;

        for (let draw = 0; draw < 6000; draw += 1)
        {
            counts[dice.die(6) - 1] += 1;
        }

        expect(Math.min(...counts)).toBeGreaterThan(880);
        expect(Math.max(...counts)).toBeLessThan(1120);
    });
});

describe('the revision a game opens at', () =>
{
    it('is the one every engine opens at, so the opening draws are keyed to the revision they make', () =>
    {
        for (const engine of ENGINES)
        {
            for (const format of engine.formats)
            {
                const seats = Array.from({ length: format.seats }, (_, seat) => seat);
                const { draws } = stakeDraws(hmacSha256, seed, OPENING, { ...MATCH, game: engine.id });
                const made = engine.create(seats, draws, { target: 3, cube: true, blinds: 'low', variant: format.variant });

                expect((made.state as { rev: number }).rev, `${ engine.id } ${ format.seats } ${ format.variant }`).toBe(OPENING);
            }
        }
    });
});
