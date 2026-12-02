---
name: backend-database
description: Use when adding or changing a TypeORM entity, a column, an index or a CHECK, writing a migration, or touching the reference seeds: what every start does to the database, and when a migration file is needed.
---

# The database

PostgreSQL through TypeORM. One DataSource, `backend/src/core/db/data-source.ts`: `synchronize: false`, the pool
from `DATABASE_POOL_MAX`, a 30 s `statement_timeout`.

## Entities

- An entity lives in its module: `api/<module>/entities/<kebab>.entity.ts`, exported from the module's
  `index.ts` and its `<M>_ENTITIES`.
- `core/db/entities.ts` names every entity by hand. No globs, here or in `core/db/migrations/index.ts`:
  TypeORM resolves a glob against the working directory and can load stale compiled files.
- A relation field is typed `Relation<X>` (or a union such as `X | null`), never a bare `X`: the modules import
  each other in a loop, and a bare class in the decorator metadata crashes the start with "Cannot access 'X'
  before initialization" (`core/db/tests/relation-types.spec.ts`).
- snake_case table and column names; `!` on fields. Decorators need `useDefineForClassFields: false`
  (pinned by `core/db/tests/decorator-metadata.spec.ts`).

## What every start does

`prepareDatabase` (`backend/src/start/database.ts`) first makes the database `DATABASE_URL` names when Postgres
has none of that name (`ensureDatabase`, `core/db/create-database.ts`: it tries the database, and only on
`3D000` runs `create database` from the server's `postgres` database). Then it calls `migrate()` (`core/db/migrate.ts`) on its own
two-connection DataSource (`migrationSource`: long statement timeout, short lock timeout), under a Postgres
advisory lock, so servers starting together migrate once:

- An empty database is built from the entities (`syncSchema`, `core/db/schema.ts`), every migration marked done.
- A database never versioned is adopted.
- Otherwise the migration files not yet applied run oldest first, each in its own transaction
  (`schema_migrations`).
- Then whatever still differs from the entities (`core/db/drift.ts`, `meaningful()`) is applied in one
  transaction and written down as the next version (`schema_versions`). What a statement would lose (a column
  dropped or retyped, a table dropped) is copied to a `kept_` table first.
- CHECKs and hand-built indexes are re-applied when their hash in `schema_rules` changes; TypeORM's diff cannot
  see a changed CHECK. Partial and DESC indexes go in `INDEXES_TYPEORM_CANNOT_EXPRESS` (`core/db/schema.ts`).

Then `seedReference` (`backend/src/seeds/reference.ts`) upserts the catalogue (games from `GAME_SEEDS` in
`api/games/games.seeds.ts`, ranks, the shop) on every boot. In development only, the wallet fixtures from
`dev/seed-wallets.ts` follow, by dynamic import.

## So, for a change

- **Most schema changes need no file.** Change the entity; the next start applies the difference.
- **A NOT NULL column on a table that has rows needs a default in its entity.** Without one the start rolls back
  and exits; `start/database.ts` logs a `fix:` for Postgres codes 22xxx, 23xxx and 42804.
- **A migration file is only for what an entity cannot say:** moving or filling rows, a rename that keeps the
  values.

## Writing a migration

1. `npm run backend:migration:new -- <PascalName>` (`dev/migration-new-cli.ts`). It builds first and needs a
   development database with no migration pending. It refuses a change that loses data (`destructive()`: DROP
   TABLE, DROP COLUMN, ALTER TYPE, TRUNCATE, DELETE) unless `--allow-loss` is passed.
2. It writes `core/db/migrations/<epoch-ms>-<PascalName>.ts` (class `<Name><ms>`) from the diff and adds it to
   `MIGRATIONS` in `core/db/migrations/index.ts`, oldest first.
3. Edit it to move the rows, read it (it runs on every database at its next start), and commit it with the entity
   change.

Nothing but a start changes the database: there is no command that migrates or syncs it. To see a change
applied, start the server (`npm run dev`).

## What catches a mistake

- `core/db/tests/migrate.spec.ts`: the migrations folder and `MIGRATIONS` match, names are PascalCase, the
  generator's output is right.
- Postgres specs (`*.postgres.spec.ts`) build a throwaway database with `syncSchema` and `seedReference`; they run
  only with `ARCADE_TEST_POSTGRES` set (see `backend-testing`). Never point them at a real database.
- Docs: `docs/operations/rollout.md` has the deploy-side steps.
