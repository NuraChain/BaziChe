---
name: backend-testing
description: Use when writing, moving or running backend specs, or when one fails: the vitest modes, where specs live, the Postgres specs that only run when asked, the specs that read source as text, and which slow ones time out under load.
---

# Backend tests

vitest, configured in `backend/vitest.config.ts` (`reflect-metadata` as a setup file, typechecking through
`backend/tsconfig.test.json`).

## Commands (from the repo root)

| Command | Runs |
|---|---|
| `npm run backend:test` | every backend spec, no database, no port |
| `npm run backend:test:ws` | the socket suite: `--mode socket`, only `core/realtime/tests/realtime.socket.spec.ts`, one file at a time, `TEST_WS=1` |
| `npm run check:full` | `tsc --noEmit -p backend/tsconfig.test.json`: the backend and every spec, including parity specs that import `frontend/src` |
| `npm run test:changed` | only the specs what is not pushed can change |
| `npm run test:shuffle` | every spec in both workspaces, in random order |
| `cd backend && npx vitest run <path>` | one file or folder |

## Where specs live

- Beside their code, in a `tests/` folder: `api/chat/tests/`, `core/db/tests/`, `engines/ludo/tests/`. Named
  `<kebab>.spec.ts`, and read as sentences (`describe('a device id')`, `it('reports ok only when ...')`).
- Specs about the whole app sit in `backend/src/tests/` (`app.spec.ts`, `key-material.spec.ts`,
  `reference-parity.spec.ts`, `well-formed.spec.ts`), with the shared helpers.
- `backend/tsconfig.json` leaves specs out of the build; `tsconfig.test.json` typechecks them.

## Helpers (`backend/src/tests/`)

- `test-postgres.ts`: `testPostgres` (`ARCADE_TEST_POSTGRES`) and `withPostgres(test)`, which makes a throwaway
  `arcade_test_<uuid>` database, runs `syncSchema` and `seedReference`, and drops it.
  `api/tables/tests/table-database.ts` does the same for the tables' specs.
- `sources.ts`: `SRC`, `sourceText(name)`, `schemaSources()`, for specs that read code as text.
- `fake-chain.ts`: a fake RPC server. `engines/poker/tests/poker-table.ts`: a poker fixture.

## Postgres specs are opt-in

`*.postgres.spec.ts` (and `api/tables/tests/ai-seat-postgres.spec.ts`) skip unless `ARCADE_TEST_POSTGRES` names
a server they may create databases on (`it.skipIf(!postgres)` or `it.skipIf(!testPostgres)`). Never point it at a database that holds
anything.

## Specs that read source as text

They pin wiring that a behaviour test cannot see. When you change that wiring ON PURPOSE, change the spec with it:

- `backend/src/tests/app.spec.ts` (near the end): the request log, `buildPorts(...)`, `jobs.stop()` lines in
  `main.ts`, `start/http.ts`, `start/jobs.ts`.
- `api/tables/tests/table-sweep.spec.ts`: the table sweep's module, timer and shutdown order.
- `core/http/tests/build-watch.spec.ts`: the build watch in `main.ts`.
- `core/http/tests/rate-limit.spec.ts`: the sign-in limit in `start/http.ts`.
- `engines/ludo/tests/ludo-purity.spec.ts`: the rules import nothing impure.
- `core/db/tests/migrate.spec.ts`: the migrations folder and its list.
- `core/tests/setup.spec.ts`, `tests/key-material.spec.ts`: `.env.example` and the root scripts.
- `tests/agents-skills.spec.ts`: `AGENTS.md` and `skills/backend/` say the same.

## Slow specs

Whole-game specs have long timeouts and are the first to time out on a loaded machine:
`engines/ai/tests/ai-games.spec.ts`, `engines/ai/tests/ai-hidden.spec.ts`,
`engines/backgammon/tests/ai-backgammon.spec.ts`, `engines/chess/tests/ai-chess.spec.ts`,
`engines/shared/tests/engine-contract.spec.ts`, `engines/chess/tests/chess-perft.spec.ts`. A timeout in a full
run: run the file alone before calling it broken.
