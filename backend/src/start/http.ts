import { fileURLToPath } from 'node:url';

import { logRequests, pipeline, requestId } from '@azerothjs/http';
import { manifestOf } from '@azerothjs/http/api';
import { serve } from '@azerothjs/http/node';
import type { PageRenderer, PageRoute } from '@azerothjs/kit';
import type { Logger } from '@azerothjs/logger';

import { callFrames } from '../api/calls/index.ts';
import { chatFrames } from '../api/chat/index.ts';
import { matchFrames } from '../api/matches/index.ts';
import { buildApi } from '../api.ts';
import { buildApp, requestLog } from '../app.ts';
import type { Services } from '../core/compose.ts';
import { dataSource } from '../core/db/data-source.ts';
import type { ServerConfig } from '../core/env.ts';
import { ownTypes, precompressed } from '../core/http/compression.ts';
import { metricsAt } from '../core/http/metrics.ts';
import type { createOps } from '../core/http/ops.ts';
import { signInRateLimit } from '../core/http/rate-limit.ts';
import type { createMonitor } from '../core/ops/monitor.ts';
import { attachRealtime } from '../core/realtime/gateway.ts';
import type { Hub } from '../core/realtime/hub.ts';
import { SOCKETS_MOST } from '../core/realtime/limits.ts';

const CLIENT_DIR = fileURLToPath(new URL('../../.dist-frontend', import.meta.url));

const SSR_ENTRY = new URL('../../.dist-server/entry.server.js', import.meta.url);

export interface HttpStart
{
    config: ServerConfig;
    log: Logger;
    ports: Services;
    hub: Hub;
    ops: ReturnType<typeof createOps>;
    monitor: ReturnType<typeof createMonitor>;
}

/**
 * The app on its port, and the realtime gateway on the same server: what the reverse proxy forwards
 * to. In production this process also serves the browser its pages; under `azeroth dev` vite does.
 */
export async function startHttp({ config, log, ports, hub, ops, monitor }: HttpStart)
{
    const serving = config.servePages;

    // One self-contained SSR bundle carries both the route table and the renderer, so importing it
    // gives the kit everything it needs. Only when this process is the one serving the browser -
    // under `azeroth dev` vite does that, and there is no bundle to import.
    const ssr = serving
        ? await import(SSR_ENTRY.href)
            .catch((error: unknown) =>
            {
                /*
                 * The SSR bundle is built by `npm run build` and imported here at boot. Missing, this
                 * throw is the whole of what a deploy sees - so it says which file and which command,
                 * rather than leaving an ERR_MODULE_NOT_FOUND pointing into `.dist-server`.
                 */
                log.error('the SSR bundle is missing - run `npm run build` before starting', {
                    path: fileURLToPath(SSR_ENTRY),
                    error
                });

                throw error;
            }) as { routes: PageRoute[]; renderPage: PageRenderer }
        : undefined;

    const app = buildApp({
        db: dataSource,
        config,
        log,
        ports,
        observe: ops.observer(logRequests(requestLog(log))),
        pages: ssr === undefined
            ? undefined
            : {
                routes: ssr.routes,
                clientDir: CLIENT_DIR,
                renderer: ssr.renderPage,

                // Embedded into every served page, so the typed client boots synchronously instead
                // of spending a round trip on /api/_manifest before its first call.
                manifest: manifestOf(buildApi(ports)),

                // Negotiated per request from the cookie `setLocale()` writes, then Accept-Language.
                // `prefix` routing is what search engines want and is recorded as broken in
                // AzerothJS/framework-bugs.md #1 - the router has no client half for it.
                locales: { supported: ['en', 'fa', 'ar', 'es', 'pt', 'hi', 'zh', 'ru', 'fr', 'tr'], default: 'en', routing: 'negotiate' }
            }
    });

    const handler = pipeline(
        app,
        ownTypes,

        // The proxy's id, when it sends one, so a line here and its line in the proxy's log are found
        // together.
        requestId({ trustInbound: config.trustProxy }),

        // The reverse proxy owns the edge: TLS and HSTS, the security headers, compressing what the
        // app writes, and the per-address ceilings on /api and /ws. What stays here is the app's own.
        ...(ssr === undefined ? [] : [precompressed(CLIENT_DIR, ['/assets/', '/world/'])]),

        // The two routes a signed-out caller makes rows and accounts with keep a tight ceiling of
        // their own, beside the proxy's.
        signInRateLimit({ apiLimit: config.apiRateMax, trustProxy: config.trustProxy }),

        // Inside the limiters, so a guess at the token is metered like any other request.
        metricsAt(config.metricsToken, () => monitor.metrics())
    );

    const served = await serve(handler, { port: config.port, hostname: config.host });

    // IMMEDIATELY after `serve`, with nothing awaited in between: until the upgrade listener is
    // registered, an Upgrade-flagged request falls through to `mountPages`' catch-all, and every
    // awaited statement here widens that window from a tick into however long the await takes.
    const detachRealtime = attachRealtime(served.server, {
        principal: (request) => ports.identity.principal(request),
        frames: { ...callFrames(), ...chatFrames(), ...matchFrames(ports, log) },
        hub,
        config,
        log,
        limits: { sockets: SOCKETS_MOST },
        watch: monitor
    });

    return { served, detachRealtime, serving };
}
