# AGENTS.md

Instructions for coding agents working in this repository. Baziche is an npm workspace: `backend/` (the
server: API, realtime, game engines, database) and `frontend/` (the app). This file covers the backend.

## Backend

TypeScript on AzerothJS (`@azerothjs/http`, `@azerothjs/ws`), TypeORM on PostgreSQL, vitest. A modular
monolith in `backend/src`: features in `api/<module>/`, game rules in `engines/`, shared infrastructure in
`core/` (`core/compose.ts` wires everything), the start in `main.ts` and `start/`, development-only code in
`dev/`. Before changing an area, load its skill from the table below.

### Commands (from the repo root)

| Command | What it does |
|---|---|
| `npm run backend:test` | every backend spec, no database |
| `npm run backend:test:ws` | the socket suite, on a real port |
| `npm run check:full` | typechecks the backend and its specs |
| `npm run build` | builds the server and the client, with the size budgets |
| `npm run backend:migration:new -- <Name>` | writes a migration file from the entities (development database) |
| `npm run backend:migrate` | brings the database to this version without serving |
| `npm run backend:schema:sync` | resets a development database to the entities |

### Hard rules

- `backend/src/contract.ts` and every `*.contract.ts` stay pure: types and pure values only. The frontend
  imports `contract.ts`, so nothing there may touch the database, the network or Node.
- Entities (`core/db/entities.ts`) and migrations (`core/db/migrations/index.ts`) are registered by hand. No globs.
- A NOT NULL column added to a table with rows needs a default in its entity.
- Game rules under `engines/<game>/rules/` are pure: no I/O, no clock, no `Math.random`.
- Server-only work goes on `Services.jobs`, never on `Ports`.
- The reverse proxy owns TLS, HSTS, security headers, compression and per-address limits; don't add them to the server.
- Postgres specs are opt-in (`ARCADE_TEST_POSTGRES`) and make their own throwaway databases; never point them
  at one that holds data.
- Never read `backend/src/core/compose.ts` (over 1000 lines) whole: grep it or read the range you need.
- Style: 4 spaces, LF, single quotes, Allman braces, named exports, `.ts` on relative imports, doc comments
  that say why.
- Commits: one per concern, no `Co-Authored-By` line.

### Skills

Each skill is a folder in `skills/backend/` with a `SKILL.md`. This table and the skills say the same
(`backend/src/tests/agents-skills.spec.ts` fails when they don't); `skills/backend/PROMPT.md` is the prompt that
rewrites them when the backend changes.

| Skill | Path | Use when |
|---|---|---|
| `backend-config` | `skills/backend/backend-config/SKILL.md` | Use when adding or changing an environment variable, a log line, an ops measure or alert, or code that only development may run: core/env.ts, .env.example, the logger, core/ops and the dev/ folder. |
| `backend-database` | `skills/backend/backend-database/SKILL.md` | Use when adding or changing a TypeORM entity, a column, an index or a CHECK, writing a migration, or touching the reference seeds: what every start does to the database, and when a migration file is needed. |
| `backend-engines` | `skills/backend/backend-engines/SKILL.md` | Use when changing a game's rules, its wire schema or its AI player under backend/src/engines, or adding a new game: the Engine contract, what keeps rules pure, and every place a game is registered. |
| `backend-jobs` | `skills/backend/backend-jobs/SKILL.md` | Use when adding or changing work the server runs by itself (a sweep, a recovery pass, a periodic check) or anything about how the server stops: Services.jobs, start/jobs.ts and the shutdown in main.ts. |
| `backend-module` | `skills/backend/backend-module/SKILL.md` | Use when adding or changing an API route or module under backend/src/api, or anything exported through contract.ts: the files a module is made of, what may import what, how it is wired in, auth, errors, and what the frontend sees. |
| `backend-realtime` | `skills/backend/backend-realtime/SKILL.md` | Use when adding or changing a WebSocket frame, a frame handler, the hub, presence, calls or voice over the socket, or a live notice sent after a write: how frames are parsed, limited, handled and sent. |
| `backend-runtime` | `skills/backend/backend-runtime/SKILL.md` | Use when changing how the backend is built, started or stopped, the HTTP pipeline in start/http.ts, or anything the reverse proxy is relied on for: the build, main.ts and the start/ stages, and the proxy contract. |
| `backend-testing` | `skills/backend/backend-testing/SKILL.md` | Use when writing, moving or running backend specs, or when one fails: the vitest modes, where specs live, the Postgres specs that only run when asked, the specs that read source as text, and which slow ones time out under load. |
