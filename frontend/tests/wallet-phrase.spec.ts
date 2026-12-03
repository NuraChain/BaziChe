import { describe, expect, it } from 'vitest';

import { browserAddress } from '../src/features/wallet/lib/browser-wallet.ts';
import { phraseKey, phraseWords } from '../src/features/wallet/lib/wallet-phrase.ts';

/** The phrase every Ethereum test chain hands out, with the first account wallets derive from it. */
const JUNK = 'test test test test test test test test test test test junk';

describe('a 12-word wallet phrase', () =>
{
    it('opens the account wallet apps derive from it first', async () =>
    {
        const secret = await phraseKey(phraseWords(JUNK));

        expect(secret).toBe('0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80');
        expect(browserAddress(secret!)).toBe('0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266');
    });

    it('takes the words however they were typed or pasted', async () =>
    {
        expect(phraseWords('  Test\ttest\n')).toEqual(['test', 'test']);
        expect(await phraseKey(JUNK.toUpperCase().split(' '))).toBe(await phraseKey(JUNK.split(' ')));
    });

    it('is refused when a word is not on the list, the checksum is wrong, or a word is missing', async () =>
    {
        expect(await phraseKey(phraseWords(JUNK.replace('junk', 'junks')))).toBeNull();
        expect(await phraseKey(phraseWords(JUNK.replace('junk', 'test')))).toBeNull();
        expect(await phraseKey(phraseWords(JUNK).slice(1))).toBeNull();
    });
});

describe('a private key typed in', () =>
{
    it('is taken with or without 0x, in either case, and refused when it is not a key', async () =>
    {
        const { privateKeyOf } = await import('../src/features/wallet/lib/browser-wallet.ts');
        const key = 'ac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';

        expect(privateKeyOf(key)).toBe(`0x${ key }`);
        expect(privateKeyOf(` 0x${ key.toUpperCase() } `)).toBe(`0x${ key }`);
        expect(privateKeyOf(key.slice(2))).toBeNull();
        expect(privateKeyOf('0x' + '0'.repeat(64))).toBeNull();
    });
});
