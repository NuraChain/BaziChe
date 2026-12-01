import 'reflect-metadata';
import './core/env-file.ts';

import { readFile } from 'node:fs/promises';

import { handleShutdownSignals } from '@azerothjs/http/node';

import { poolOf } from './api/reconcile/index.ts';
import { buildPorts, type Services } from './core/compose.ts';
import { dataSource } from './core/db/data-source.ts';
import { loadServerConfig } from './core/env.ts';
import { watchBuild } from './core/http/build-watch.ts';
import { createOps } from './core/http/ops.ts';
import { createMonitor } from './core/ops/monitor.ts';
import { createServerLogger } from './core/logger.ts';
import { prepareDatabase } from './start/database.ts';
import { startHttp } from './start/http.ts';
import { startHub } from './start/hub.ts';
import { startJobs } from './start/jobs.ts';

/**
 * The server's start, in the order it has to happen: the database, the hub and the ports that tell
 * it what changed, the app on its port, the passes that run by themselves, and how it all stops.
 * Each stage is in `start/`.
 */

const BUILT = new URL('../.dist-frontend/.vite/built.json', import.meta.url);

const BUILD_LOOK_MS = 5_000;

/** sysexits' "temporary failure, try again": a supervisor starts the server again, on the new build. */
const REBUILT_EXIT = 75;

/**
 * How long the close frames get before the sockets under them are destroyed.
 *
 * A WebSocket close is a small write; a quarter of a second is far longer than it needs on a
 * loopback or a healthy link, and short enough that a restart does not feel stalled. Waiting for
 * every peer to ECHO the close would be the complete answer and is not worth it here - a client
 * that has read the frame already knows the code, which is the whole point.
 */
const GOODBYE_MS = 250;

const config = loadServerConfig();
const log = createServerLogger(config);

await prepareDatabase(config, log);

let goingDown = false;

// ONE instance, shared by the API and by the gateway. It used to be built twice here, once for
// the manifest and once inside `buildApp`, and neither survived the expression it was created in.
const ops = createOps();

// The hub asks the ports and the monitor only once frames flow, after both are built below.
let ports: Services;
let monitor: ReturnType<typeof createMonitor>;

const { hub, chat } = startHub({ config, log, ports: () => ports, monitor: () => monitor });

monitor = createMonitor({
    now: () => Date.now(),
    sample: () => ports.jobs.sample(),
    sockets: () => hub.size(),
    outboxes: () => hub.outboxes(),
    families: (minutes) => ops.families(minutes),
    familyTotals: () => ops.familyTotals(),
    process: () =>
    {
        const health = ops.health();

        return { uptime: health.uptime, rss: health.rss, heap: health.heap, loop: health.loop, pool: poolOf(dataSource) };
    },
    said: (level, event, fields) => (level === 'error' ? log.error(event, fields) : log.warn(event, fields))
});

ports = buildPorts(dataSource, config, hub, {
    present: (userIds) => goingDown ? new Set(userIds) : hub.present(userIds),
    online: () => hub.online(),
    calls: () => hub.calls(),
    sockets: () => hub.size(),
    looking: (tableId) => hub.looking(tableId)
}, (event, fields, level = 'info') => log[level](event, fields), undefined, { health: () => ops.health(), watch: monitor });

const emptied = await ports.jobs.emptyCallRooms();

if (emptied > 0)
{
    log.info('everybody out of the call rooms this server starts without', { emptied });
}

const { served, detachRealtime, serving } = await startHttp({ config, log, ports, hub, ops, monitor });

const jobs = startJobs({ ports, chat, monitor, ops, log });

let rebuilt = false;

const unwatchBuild = serving
    ? watchBuild(() => readFile(BUILT, 'utf8').catch(() => null), () =>
    {
        rebuilt = true;
        log.error('a new build was finished under this server, whose pages still name the files of the one it started on: it stops, so it can be started on the new build');

        // Emitted rather than sent: Windows has no signal a process can send itself, and kills it outright.
        process.emit('SIGTERM');
    }, BUILD_LOOK_MS)
    : () => undefined;

handleShutdownSignals(served, {
    /**
     * The window where connections are still live.
     *
     * Sockets get closed HERE, with a close frame carrying a code, because after this the
     * framework destroys what is left and the other end sees 1006 - indistinguishable from the
     * network failing. The database must still be up while that drain runs.
     */
    beforeShutdown: async () =>
    {
        unwatchBuild();
        await jobs.stop();

        goingDown = true;

        // A close FRAME with a code, before anything is destroyed. `detach()` destroys what is
        // left, and a destroyed socket reaches the other end as 1006 - indistinguishable from the
        // network failing, which sends every client into a reconnect backoff for a restart they
        // were told about.
        const saidGoodbye = hub.closeAll(1001, 'Server restarting');

        // And the goodbye has to actually LEAVE before the socket under it is destroyed. `close()`
        // is a write, and `detach()` was called in the same synchronous block - so the frame was
        // still in Node's outgoing buffer when the socket was torn down, and every client got the
        // 1006 the comment above says this ordering prevents. The ordering was right and the
        // timing was not.
        //
        // Bounded, and skipped entirely when nobody is connected: a restart must not wait a
        // quarter of a second for an empty server.
        if (saidGoodbye > 0)
        {
            await new Promise<void>((resolve) => setTimeout(resolve, GOODBYE_MS));
        }

        detachRealtime();
        log.info('sockets closed', { saidGoodbye });
    },

    /** Nothing is connected any more, so the pool can go. */
    beforeExit: async () =>
    {
        await dataSource.destroy();
        log.info('database closed');
    },

    exit: (code) => process.exit(rebuilt ? REBUILT_EXIT : code)
});

log.info('listening', { port: served.port, env: config.env, origin: config.origin });
