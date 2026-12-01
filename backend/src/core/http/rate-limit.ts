import { rateLimit, type HandlerWrapper } from '@azerothjs/http';

/**
 * Applies an edge middleware only to the paths it is meant for.
 *
 * `pipeline()` wraps the whole handler, and a rate limiter wrapped that way meters everything -
 * including the forty static assets a single cold page load pulls. That is the wrong unit: a
 * file served from disk with an ETag costs almost nothing, while an API call costs a database
 * round trip, and one budget cannot be right for both. Metering the cheap thing at the rate the
 * expensive thing needs is how a normal visitor gets 429s on their own JavaScript.
 */
export function forPaths(matches: (pathname: string) => boolean, wrapper: HandlerWrapper): HandlerWrapper
{
    return (next) =>
    {
        const wrapped = wrapper(next);
        return {
            handle: (request) => (matches(routedPath(new URL(request.url).pathname))
                ? wrapped.handle(request)
                : next.handle(request))
        };
    };
}

export function routedPath(pathname: string)
{
    const segments = pathname.split('/').filter((segment) => segment !== '').map((segment) =>
    {
        try
        {
            return decodeURIComponent(segment);
        }
        catch
        {
            return segment;
        }
    });

    return `/${ segments.join('/') }`;
}

export const SIGN_IN_SHARE = 20;

export const SIGN_IN_LEAST = 10;

export function isSignIn(pathname: string)
{
    return pathname === '/api/auth/challenge' || pathname === '/api/auth/wallet';
}

export function signInLimit(apiLimit: number)
{
    return Math.max(SIGN_IN_LEAST, Math.floor(apiLimit / SIGN_IN_SHARE));
}

/**
 * The sign-in routes' own ceiling, per address. The proxy meters `/api` as a whole; these two are
 * the routes a caller who is not signed in makes rows and accounts with, so they keep a tighter
 * budget here as well. `trustProxy` reads the address the proxy appended to `X-Forwarded-For`.
 */
export function signInRateLimit(options: { apiLimit: number; trustProxy: boolean })
{
    return forPaths(isSignIn, rateLimit({
        limit: signInLimit(options.apiLimit),
        windowMs: 60_000,
        trustProxy: options.trustProxy
    }));
}
