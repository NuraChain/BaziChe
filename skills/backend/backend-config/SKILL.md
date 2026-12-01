---
name: backend-config
description: Use when adding or changing an environment variable, a log line, an ops measure or alert, or code that only development may run: core/env.ts, .env.example, the logger, core/ops and the dev/ folder.
---

# Configuration, logs and ops

## Environment variables (`backend/src/core/env.ts`)

- `loadServerConfig()` reads one shape through AzerothJS's `loadConfig` (`str`, `num`, `oneOf`) and a local
  `optional(name, { secret })`. `ServerConfig` is its return type.
- **Every name must be written**, even a feature's: written empty, the feature is off. `unwritten` refuses a
  start that lacks one, naming each.
- Production refuses more (`unsafeForProduction`: a session secret of at least `SECRET_LEAST` = 32 characters, a
  real origin); `metricsRefused` checks `METRICS_TOKEN`.
- Development or production follows from the command (`npm run dev` / `npm start`); `NODE_ENV` in the file is
  never read. `core/env-file.ts` loads the root `.env` without overriding what is already set.

### Adding a variable

1. Add it to the shape in `core/env.ts`; `{ secret: true }` when it is one (the logger also hides keys like
   `secret`, `token`, `DATABASE_URL`).
2. Add it to the root `.env.example`, with a comment that says what it is for. A secret is written empty there
   (`backend/src/tests/key-material.spec.ts`).
3. `tools/setup.ts` (`npm run setup`, which also runs before `dev` and `start`) adds to an existing `.env` every
   name `.env.example` has and it lacks; a feature's is added empty, so it stays off.

## Logging (`backend/src/core/logger.ts`)

- `createServerLogger(config)`: `warn` and above in production, `debug` otherwise, to the terminal and to ndjson
  files in `.logs/` at the repo root.
- An event is a plain lowercase phrase with fields: `log.info('database ready', { pool })`,
  `log.error('the database could not be brought to this version', { reason, fix })`. Say what happened in words
  a person reads; put a `fix` field on an error a person must act on.
- Modules that log through the ports get a `Note` (`(event, fields, level?)`), not the logger.

## Ops (`backend/src/core/ops/`)

- `measures.ts`: the families, queues, workers, refusals, close codes and alert thresholds (`SAMPLE_MS` = 30 s).
  `REFUSALS` is re-exported to the admin page through `contract.ts`.
- `monitor.ts` (`createMonitor`, every dependency injected), `rings.ts` (minute counters), `prometheus.ts`
  (`/api/metrics`, only with `METRICS_TOKEN`). The monitor raises and clears alerts in the log.
- A pass reports to it with `monitor.passed(worker, { faults })` (see `backend-jobs`).

## Development-only code (`backend/src/dev/`)

Fixtures, the migration generator, schema sync. Production code imports it in two places only:
`core/env.ts` (`DEV_ORIGIN`, a constant) and `start/database.ts` (a dynamic import of `dev/seed-wallets.ts` when
`config.env === 'development'`). Keep it that way: a production process never loads the rest of `dev/`.
