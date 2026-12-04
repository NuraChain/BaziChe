import { describe, expect, it } from 'vitest';

import { browserAddress, privateKeyOf } from '../src/features/wallet/lib/browser-wallet.ts';
import { phraseKey } from '../src/features/wallet/lib/wallet-phrase.ts';

/** The phrase every Ethereum test chain hands out, with the first account wallets derive from it. */
const JUNK = 'test test test test test test test test test test test junk';
const words = (phrase: string) => phrase.split(' ');

describe('a 12-word wallet phrase', () =>
{
    it('opens the account wallet apps derive from it first', async () =>
    {
        const secret = await phraseKey(words(JUNK));

        expect(secret).toBe('0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80');
        expect(browserAddress(secret!)).toBe('0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266');
    });

    it('takes the words in any case, with spaces round them', async () =>
    {
        expect(await phraseKey(words(JUNK.toUpperCase()).map((word) => ` ${ word }\t`))).toBe(await phraseKey(words(JUNK)));
    });

    it('is refused when a word is not on the list, the checksum is wrong, or a word is missing', async () =>
    {
        expect(await phraseKey(words(JUNK.replace('junk', 'junks')))).toBeNull();
        expect(await phraseKey(words(JUNK.replace('junk', 'test')))).toBeNull();
        expect(await phraseKey(words(JUNK).slice(1))).toBeNull();
    });
});

describe('a 24-word wallet phrase', () =>
{
    /** All-zero entropy: 23 times the first word, then the one whose bits end in the 8-bit checksum. */
    const ZERO = `${ 'abandon '.repeat(23) }art`;

    it('opens a wallet when its 8-bit checksum holds, and a different one from 12 words', async () =>
    {
        const secret = await phraseKey(words(ZERO));

        expect(secret).toMatch(/^0x[0-9a-f]{64}$/u);
        expect(secret).not.toBe(await phraseKey(words(JUNK)));
    });

    it('is refused when its checksum does not hold', async () =>
    {
        expect(await phraseKey(words(`${ 'abandon '.repeat(23) }about`))).toBeNull();
    });
});

describe('a private key typed in', () =>
{
    it('is taken with or without 0x, in either case, and refused when it is not a key', () =>
    {
        const key = 'ac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';

        expect(privateKeyOf(key)).toBe(`0x${ key }`);
        expect(privateKeyOf(` 0x${ key.toUpperCase() } `)).toBe(`0x${ key }`);
        expect(privateKeyOf(key.slice(2))).toBeNull();
        expect(privateKeyOf('0x' + '0'.repeat(64))).toBeNull();
    });
});
