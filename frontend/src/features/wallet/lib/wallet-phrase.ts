import { sha256 } from '@noble/hashes/sha2.js';

import { hexOf } from '../../../../../backend/src/contract.ts';

/**
 * How many words a wallet app's phrase has: 12 (128 bits of entropy and 4 of checksum), the most
 * common, or 24 (256 and 8), which some apps and every hardware wallet show.
 */
export const PHRASE_LENGTHS = [12, 24] as const;

export type PhraseLength = typeof PHRASE_LENGTHS[number];

/** The length a phrase is typed in until somebody asks for the other. */
export const PHRASE_WORDS: PhraseLength = 12;

/**
 * The browser key a 12- or 24-word BIP-39 phrase stands for, or null when the words are not one.
 *
 * The key is the one MetaMask and every other wallet app derives as the first account
 * (m/44'/60'/0'/0/0), so the same words sign in as the same address here as there. The words
 * are checked against the English list and the phrase's checksum before anything is derived, so a
 * mistyped word is refused instead of opening a different, empty wallet.
 *
 * viem's account code and its word list are fetched only here, when somebody actually types a
 * phrase: they are for the few who come back that way.
 */
export async function phraseKey(words: readonly string[]): Promise<string | null>
{
    if (!(PHRASE_LENGTHS as readonly number[]).includes(words.length))
    {
        return null;
    }

    // Each word as it is compared: what a person typed, without its case or the spaces round it.
    const clean = words.map((typed) => typed.trim().toLowerCase());
    const { english, mnemonicToAccount } = await import('viem/accounts');
    const indexes = clean.map((word) => english.indexOf(word));

    if (indexes.some((index) => index < 0))
    {
        return null;
    }

    // Words of 11 bits: the entropy (32 bits for every 3 words), then as many bits as it has 32-bit
    // pieces, which must be the start of its SHA-256: 128 and 4 for 12 words, 256 and 8 for 24.
    const bits = indexes.map((index) => index.toString(2).padStart(11, '0')).join('');
    const checked = words.length / 3;
    const size = checked * 32;
    const entropy = new Uint8Array(size / 8).map((_, at) => parseInt(bits.slice(at * 8, at * 8 + 8), 2));
    const checksum = sha256(entropy)[0] >> (8 - checked);

    if (parseInt(bits.slice(size), 2) !== checksum)
    {
        return null;
    }

    const secret = mnemonicToAccount(clean.join(' ')).getHdKey().privateKey;

    return secret === null ? null : hexOf(secret);
}
