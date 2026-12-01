import { object, number, boolean, enumOf, literal } from '@azerothjs/schema';
import { STAFF_ROLES } from '../admin/admin.contract.ts';
import { string } from '../../core/lib/wire.ts';

/**
 * The signed-in account, as the browser sees it.
 *
 * Every account signed a challenge with a wallet key, which is the only way an identity exists.
 */
export const account = object({
    id: string(),
    handle: string(),
    displayName: string(),
    bio: string(),
    avatar: string().optional(),
    hue: number(),
    isMinor: boolean(),
    joinedAt: string().optional(),

    /**
     * The wallet this account signs in with. Absent only while the link is being written - the
     * UI renders it as "no wallet linked" rather than assuming.
     */
    address: string().optional(),
    staff: enumOf(STAFF_ROLES).optional(),

    /** Present while the shop is open here, so every door to it is drawn without asking. */

    /** The reader's own profile looks, as everybody else is shown them; absent for Classic. */
    deco: string().optional(),
    nameplate: string().optional(),
    theme: string().optional(),
    effect: string().optional(),


    /**
     * True while this SESSION signed in with a guest key the browser holds. Everything on chain is
     * off for it, and the settings offer the key's export instead of the vault.
     */
    guest: literal(true).optional()
});

/** The current session, or nothing. A signed-out browser is not an error. */
export const sessionState = object({
    account: account.optional(),

    /**
     * Said only when the cookie the browser sent named a session that was ENDED, rather than one
     * that ran out: signed out everywhere, its device revoked, or the staff signing the person out.
     * The browser throws its chat keys away on this alone. A session that ran out says nothing, and
     * the same person signing back in reads what they read before.
     */
    ended: enumOf(['revoked']).optional()
});

export const challengeInput = object({ address: string(), device: string({ max: 22 }).optional() });

/**
 * The exact bytes to sign. The client renders them for the wallet and never composes its own -
 * every field is a claim the server relies on when it verifies.
 */
export const challenge = object({
    nonce: string(),
    message: string(),
    expiresAt: string()
});

export const walletSignIn = object({
    address: string(),
    nonce: string(),
    signature: string(),
    providerRdns: string().optional(),

    /**
     * Signed by a guest key this browser made, not a wallet. Self-declared, and it only ever takes
     * away: a guest session has nothing on chain, so claiming it falsely costs the claimer alone.
     */
    guest: boolean().optional(),

    /** The code in the invite link somebody followed here, kept by the browser until a wallet signs in. Anything that is no code is let go of. */
    invite: string({ max: 32 }).optional(),
    device: object({
        id: string({ max: 22 }),
        exchangeKey: string({ max: 512 }),
        signingKey: string({ max: 512 }),
        label: string({ trim: true, max: 64 })
    }).optional()
});

export const signOutResult = object({ ended: number() });
