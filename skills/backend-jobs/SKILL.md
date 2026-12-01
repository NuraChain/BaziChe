---
name: backend-jobs
description: Use when adding or changing work the server runs by itself (a sweep, a recovery pass, a periodic check) or anything about how the server stops: Services.jobs, start/jobs.ts and the shutdown in main.ts.
---

# Background passes

The server runs its own passes: turn and table sweeps, system seats, calls, stakes, shop, donations, markets,
NFTs, reconciliation, the monitor's sample, expiry and housekeeping. They start in
`backend/src/start/jobs.ts` (`startJobs`) after the HTTP server is up, and stop in the shutdown in
`backend/src/main.ts`.

## Where the work goes

- The work itself is a method on `Services.jobs`: declared in the `Services` interface in
  `backend/src/core/compose.ts`, named in the `jobs: {...}` block of the object `buildPorts` returns there, and
  written in the piece of `core/compose/` it belongs to (`sweeps.ts` for tables and matches, `calls.ts`,
  `money.ts` for the chain's work) or in its module's service.
- **Never on `Ports`.** `Ports` is what the API sees, and the browser's typecheck follows it.
- A pass takes a time budget (`sweepStakes(4_000)`) and returns counts and faults; it does not log. Logging and
  the monitor are `start/jobs.ts`'s.

## Starting it (`start/jobs.ts`)

```ts
const stopX = repeating(firstMs, everyMs, () => ports.jobs.x(budgetMs)
    .then(({ moved, faults }) => { /* log what happened, monitor.passed(...) */ })
    .catch((error: unknown) => log.error('x sweep failed', { error })));
```

- `repeating` runs the next pass `everyMs` after the last one ENDS, never on a clock, so a slow pass is never
  overlapped; it `unref`s, so it never holds the process open.
- The pass catches its own failure: a pass that cannot run is a housekeeping problem, not an outage.
- A fault that repeats is logged once until it changes or clears: `newlyFailed(told, faults, error)`.
- Add `stopX()` to `stop()`. Its order matters: `ports.jobs.stopSeats()` is awaited in the middle.

## The shutdown (`main.ts`)

`beforeShutdown`: stop the build watch, `await jobs.stop()`, set `goingDown` (presence then answers everyone
"here"), `hub.closeAll(1001, ...)`, wait `GOODBYE_MS` so the close frames leave, `detachRealtime()`.
`beforeExit` closes the database. Jobs stop BEFORE the hub lets everyone go, so no pass calls a hub that is
gone.

## What catches a mistake

These specs read the source as text and pin the wiring; update them when the shape changes on purpose:

- `api/tables/tests/table-sweep.spec.ts`: the table sweep runs every 30 s through `repeating`, never
  `setInterval`; `stopTables()` is in `stop()`; `await jobs.stop()` and `goingDown = true` come before
  `hub.closeAll(`.
- `backend/src/tests/app.spec.ts`: `ops.stop()` in `start/jobs.ts`, `await jobs.stop();` in `main.ts`, the
  `buildPorts(...)` call in `main.ts`.
- `core/http/tests/build-watch.spec.ts`: the build watch and the rebuild exit code in `main.ts`.
