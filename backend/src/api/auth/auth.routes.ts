import { feature, reply } from '@azerothjs/http/api';
import { clearSessionCookie, readSessionToken, sessionCookie, type SessionGuard } from '../../core/http/auth.ts';
import { avatarInput, avatarResult, handleInput, handleResult, profileInput } from '../profile/profile.contract.ts';
import { account, challenge, challengeInput, sessionState, signOutResult, walletSignIn } from './auth.schema.ts';
import type { IdentityPort } from './auth.types.ts';

/** The account as its own session sees it: a guest session says so, and nothing else does. */
function asSignedIn<T extends object>(found: T, guest: boolean): T & { guest?: true }
{
    return guest ? { ...found, guest: true } : found;
}

export function authRoutes(ports: { identity: IdentityPort }, session: SessionGuard)
{
    return {
        /**
         * Signing in. The feature carries NO guard - it is the way in - so each route says for
         * itself whether it needs one. `routes.with(session)` is the greppable inventory of the
         * ones that do.
         */
        auth: feature('/auth', (routes) => ({
            /**
             * Who is signed in, if anyone.
             *
             * Answers 200 with an absent account rather than 401, because "signed out" is a
             * normal state for this route and the client asks it on every boot. A 401 here would
             * make a perfectly healthy first visit look like a failure in the console.
             */
            me: routes.get('/me', { output: sessionState }, async (context) =>
            {
                const principal = await ports.identity.principal(context.request);
                if (principal === null)
                {
                    const ended = await ports.identity.ended(context.request);
                    return ended === null ? {} : { ended };
                }
                const found = await ports.identity.me(principal.userId);
                if (found === null)
                {
                    return {};
                }
                const account = asSignedIn(found, principal.guest === true);

                // The cookie is sent again, a whole lifetime from now, as the session row slides:
                // a cookie that ran out on day thirty would sign a daily player out all the same.
                const token = readSessionToken(context.request, ports.identity.secureCookies);
                return token === null
                    ? { account }
                    : reply(200, { account }, { 'set-cookie': sessionCookie(token, ports.identity.secureCookies) });
            }),

            /**
             * Issues the challenge a wallet must sign.
             *
             * POST, not GET: it writes a nonce row. A GET that mutates is a GET a browser will
             * happily prefetch.
             */
            challenge: routes.post(
                '/challenge',
                { input: challengeInput, output: challenge },
                (context) => ports.identity.challenge(context.input.address, context.input.device)
            ),

            /** Verifies the signature, burns the nonce, and sets the session cookie. */
            wallet: routes.post(
                '/wallet',
                { input: walletSignIn, output: sessionState },
                async (context) =>
                {
                    const established = await ports.identity.signInWithWallet({
                        address: context.input.address,
                        nonce: context.input.nonce,
                        signature: context.input.signature,
                        providerRdns: context.input.providerRdns,
                        userAgent: context.request.headers.get('user-agent') ?? '',
                        guest: context.input.guest,
                        invite: context.input.invite,
                        device: context.input.device
                    });

                    return reply(200, { account: asSignedIn(established.account, context.input.guest === true) }, {
                        'set-cookie': sessionCookie(established.token, ports.identity.secureCookies)
                    });
                }
            ),

            signOut: routes.with(session).post(
                '/sign-out',
                { output: signOutResult },
                async (context) =>
                {
                    await ports.identity.signOut(context.principal.sessionId);
                    return reply(200, { ended: 1 }, {
                        'set-cookie': clearSessionCookie(ports.identity.secureCookies)
                    });
                }
            ),

            /**
             * Ends every session for this account, this one included. What a person reaches for
             * after losing a laptop, so it must not leave the current device signed in.
             */
            signOutEverywhere: routes.with(session).post(
                '/sign-out-everywhere',
                { output: signOutResult },
                async (context) =>
                {
                    const ended = await ports.identity.signOutEverywhere(context.principal.userId);
                    return reply(200, { ended }, {
                        'set-cookie': clearSessionCookie(ports.identity.secureCookies)
                    });
                }
            ),

            claimHandle: routes.with(session).post(
                '/handle',
                { input: handleInput, output: handleResult },
                async (context) =>
                {
                    const handle = await ports.identity.claimHandle(context.principal.userId, context.input.handle);
                    return { handle };
                }
            ),

            /**
             * The display name and the bio, which are the account's to write.
             *
             * Separate from `/handle` because a handle is CLAIMED and can be refused, and one
             * request that half-succeeds leaves somebody unable to tell which half did.
             */
            profile: routes.with(session).post(
                '/profile',
                { input: profileInput, output: account },
                async (context) => asSignedIn(await ports.identity.setProfile(context.principal.userId, context.input), context.principal.guest === true)
            ),

            avatar: routes.with(session).post(
                '/avatar',
                { input: avatarInput, output: avatarResult },
                (context) => ports.identity.uploadAvatar(context.input.data)
            )
        }))
    };
}
