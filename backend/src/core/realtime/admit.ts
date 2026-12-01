import type { IncomingMessage } from 'node:http';

import { readSessionToken } from '../http/auth.ts';
import { isOurs } from '../http/origin.ts';

export interface AdmitOptions
{
    /** `PUBLIC_ORIGIN`: the origin the browser is really on. Configuration, never a header. */
    origin: string;

    secureCookies: boolean;

    /** Told what the gate decided: why it refused, or null for an upgrade it let through. */
    told?(refusal: 'origin' | 'cookie' | null): void;
}

/**
 * The handshake gate. Synchronous, because the framework's is.
 *
 * `verifyOrigin` is typed `=> boolean` and consumed directly, so an `async` gate would return a
 * truthy Promise and admit everyone. TypeScript refuses to let that be written here, and this
 * function stays synchronous so it stays that way.
 *
 * It cannot look a session up - that needs the database - so it checks only that a session
 * cookie is PRESENT. Whether it names a live session is settled after the 101, and a socket that
 * fails it is closed 4401 with a close frame rather than destroyed.
 *
 * Two refusals, in cost order:
 *
 * 1. The origin union. `isSameOrigin` alone breaks the QA run, where the browser is on
 *    `localhost:4900` and `PUBLIC_ORIGIN` is `localhost:3100`; `config.origin` alone breaks it
 *    the other way, where the browser and the server share `:4900`. Both are ordinary
 *    deployments, so the gate is the union and is no weaker than the framework's default.
 * 2. A missing or opaque Origin is refused. Stricter than the default, and right: this endpoint
 *    serves browsers, and a browser always sends one.
 *
 * How many handshakes one address may make is the reverse proxy's to meter, in front of `/ws`.
 */
export function admit(options: AdmitOptions): (origin: string | null, request: IncomingMessage) => boolean
{
    const decided = (refusal: 'origin' | 'cookie' | null) =>
    {
        options.told?.(refusal);
        return refusal === null;
    };

    return (origin, request) =>
    {
        if (origin === null || origin === 'null' || !isOurs(origin, request.headers.host, options.origin))
        {
            return decided('origin');
        }

        return decided(readSessionToken(toWebRequest(request), options.secureCookies) === null ? 'cookie' : null);
    };
}

/**
 * The cookie header as something `readSessionToken` can read.
 *
 * A `Request` rather than a hand-rolled cookie parse, so the socket path and the HTTP path agree
 * about which cookie name is in force - `__Host-nura.session` under TLS and `nura.session`
 * without it. Two parsers would be two answers.
 */
export function toWebRequest(request: IncomingMessage)
{
    const headers = new Headers();
    const cookie = request.headers.cookie;
    if (cookie !== undefined)
    {
        headers.set('cookie', cookie);
    }
    return new Request(`http://${ request.headers.host ?? 'local' }${ request.url ?? '/ws' }`, { headers });
}
