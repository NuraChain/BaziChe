import { sha256 } from '@noble/hashes/sha2.js';

/** How many words the phrase a wallet app shows has: 128 bits of entropy and 4 of checksum. */
export const PHRASE_WORDS = 12;

/** One word as it is compared: what a person typed, without its case or the spaces round it. */
const wordOf = (typed: string) => typed.trim().toLowerCase();

/**
 * Splits whatever was typed or pasted into one box into its words, so a whole phrase pasted into
 * the first box fills all twelve.
 */
export function phraseWords(typed: string)
{
    return typed.split(/\s+/u).map(wordOf).filter((word) => word !== '');
}

/**
 * The browser key a 12-word BIP-39 phrase stands for, or null when the words are not one.
 *
 * The key is the one MetaMask and every other wallet app derives as the first account
 * (m/44'/60'/0'/0/0), so the same twelve words sign in as the same address here as there. The words
 * are checked against the English list and the phrase's checksum before anything is derived, so a
 * mistyped word is refused instead of opening a different, empty wallet.
 *
 * viem's account code and its word list are fetched only here, when somebody actually types a
 * phrase: they are for the few who come back that way.
 */
export async function phraseKey(words: readonly string[]): Promise<string | null>
{
    if (words.length !== PHRASE_WORDS)
    {
        return null;
    }

    const { english, mnemonicToAccount } = await import('viem/accounts');
    const indexes = words.map((word) => english.indexOf(wordOf(word)));

    if (indexes.some((index) => index < 0))
    {
        return null;
    }

    // 12 words of 11 bits: 128 bits of entropy, then 4 bits that must be the start of its SHA-256.
    const bits = indexes.map((index) => index.toString(2).padStart(11, '0')).join('');
    const entropy = new Uint8Array(16).map((_, at) => parseInt(bits.slice(at * 8, at * 8 + 8), 2));
    const checksum = sha256(entropy)[0] >> 4;

    if (parseInt(bits.slice(128), 2) !== checksum)
    {
        return null;
    }

    const secret = mnemonicToAccount(words.map(wordOf).join(' ')).getHdKey().privateKey;

    return secret === null ? null : `0x${ Array.from(secret, (byte) => byte.toString(16).padStart(2, '0')).join('') }`;
}
