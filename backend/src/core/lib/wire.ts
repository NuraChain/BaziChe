import { number, type Infer, object, type StringOptions, string as text, boolean } from '@azerothjs/schema';

const NUL = String.fromCharCode(0);

const NUL_FREE = new RegExp(`^[^${ NUL }]*$`);

export const SAYS_SOMETHING = new RegExp(`^[^${ NUL }]*[^\\s${ NUL }][^${ NUL }]*$`);

export const string = (options: StringOptions = {}) => text({ pattern: NUL_FREE, ...options });

export const said = () => string({ min: 3, max: 500, pattern: SAYS_SOMETHING });

/** Bilingual reference content. The UI reads it through `locale.text()`. */
export const localizedText = object({
    en: string(),
    fa: string()
});

export const walletCall = object({
    from: string(),
    to: string(),
    data: string(),
    value: string(),
    chainId: number(),
    gasPrice: string().optional()
});

export type WalletCall = Infer<typeof walletCall>;

export const langQuery = object({ lang: string({ trim: true, max: 32 }).optional() });

/** The answer to a write that has nothing to report but that it happened. */
export const ack = object({ ok: boolean() });

export const sinceQuery = object({ rev: string().optional() });

/** The keyset cursor, opaque to the client: the last row of the page it already has. */
export const cursorQuery = object({ cursor: string().optional() });

/** A price the staff set, in wei: a whole number, under a million NURA. */
export const WEI = /^[1-9][0-9]{0,23}$/;
