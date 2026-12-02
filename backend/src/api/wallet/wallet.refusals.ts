/**
 * Why the relay a browser wallet signs through said no. The words are API: the browser wallet turns
 * `no-funds` into the "not enough NURA" every wallet gives, and the others into a failed send.
 */
export const WALLET_REFUSALS = {
    'no-funds': 409,
    'nonce': 409,
    'chain-off': 503
} as const satisfies Record<string, 409 | 503>;

export type WalletRefusal = keyof typeof WALLET_REFUSALS;

export const isWalletRefusal = (value: string): value is WalletRefusal => Object.hasOwn(WALLET_REFUSALS, value);
