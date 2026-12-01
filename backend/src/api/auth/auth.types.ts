import type { Infer } from '@azerothjs/schema';
import type { account, sessionState, challenge } from './auth.schema.ts';
import type { Principal } from '../../core/http/auth.ts';

export type Account = Infer<typeof account>;

export type SessionState = Infer<typeof sessionState>;

export type Challenge = Infer<typeof challenge>;

/** What a sign-in hands back: the account, and the bearer token the cookie will carry. */
export interface Established
{
    token: string;
    account: Account;
}

export interface IdentityPort
{
    /** Resolves the caller from a request's cookie. Null when signed out - not an error. */
    principal(request: Request): Promise<Principal | null>;

    /** Whether the cookie a request carries names a session that was ended rather than one that ran out. */
    ended(request: Request): Promise<'revoked' | null>;

    me(userId: string): Promise<Account | null>;

    challenge(address: string, deviceId?: string | undefined): Promise<Challenge>;

    signInWithWallet(input: {
        address: string;
        nonce: string;
        signature: string;
        providerRdns?: string | undefined;
        userAgent: string;
        guest?: boolean | undefined;
        invite?: string | undefined;
        device?: { id: string; exchangeKey: string; signingKey: string; label: string } | undefined;
    }): Promise<Established>;

    signOut(sessionId: string): Promise<void>;
    signOutEverywhere(userId: string): Promise<number>;
    claimHandle(userId: string, handle: string): Promise<string>;

    /**
     * Writes the part of a profile somebody writes for themselves.
     *
     * Separate from `claimHandle` because a handle can be REFUSED - it is claimed against a unique
     * index - and one request that half-succeeds is worse than two that each say what happened.
     */
    setProfile(userId: string, input: { displayName: string; bio: string; avatar?: string | undefined }): Promise<Account>;

    uploadAvatar(data: string): Promise<{ url: string }>;

    avatar(hash: string): Promise<{ type: string; bytes: Uint8Array } | null>;

    /** Whether cookies must carry Secure. Decided by configuration, never by a request. */
    readonly secureCookies: boolean;
}
