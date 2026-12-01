# Backend architecture

The backend is a modular monolith: one process, one database, one deploy, cut into modules that
reach each other only through what each one chooses to expose.

## Layout

```
backend/src/
├── main.ts            starts the server: database, composition, HTTP, realtime, jobs
├── app.ts             the HTTP app: the API under /api, raw byte routes, pages
├── api.ts             combines every module's routes into buildApi(); declares Ports and type Api
├── contract.ts        everything the frontend may import, and the only backend file it imports
├── seeds/             what main.ts writes at start in every environment: the reference rows
├── dev/               development only: the wallet seed and its fixtures, the dev server's origin,
│                      and the schema:sync and migration:new tools; production never loads it
├── api/<module>/      one folder per module (below)
├── engines/           pure game logic: rules, adapters and AI per game
│   ├── <game>/        rules/, ai/, <game>.engine.ts (the Engine contract), <game>.schema.ts
│   ├── ai/            the AI runtime, its worker and the agent registry
│   ├── shared/        engine contract, judge, randomness, fair, rating, levels, cards, sides
│   └── engines.schema.ts   the wire unions of every game's board, log and play
└── core/              infrastructure no module owns
    ├── compose.ts     the composition root: builds every service and port, wires them together
    ├── http/ db/ realtime/ chain/ ops/ lib/
    └── env.ts logger.ts
```

Migrations stay central in `core/db/migrations/`. `core/db/entities.ts` lists every module's
entities, in the order the data source has always had them.

### A module

```
api/<module>/
├── index.ts                  the server-side public surface: services, port, routes, entities, <MODULE>_ENTITIES
├── <module>.contract.ts      the browser-safe public surface: schemas, types, rules, routes, pure helpers
├── <module>.routes.ts        <module>Routes(ports, session): the module's feature('/<path>', ...)
├── <module>.port.ts          create<Name>Port(deps): the port its routes call, built by core/compose.ts
├── <module>.service.ts       create<Name>Service(...): the module's work against the database
├── <module>.schema.ts        @azerothjs/schema declarations
├── <module>.types.ts         Infer<> types and the port interface
├── <module>.rules.ts         limits, policy, refusals (also .policy.ts, .refusals.ts)
├── <module>.realtime.ts      socket frames the module answers (calls, chat, matches)
├── <module>.<role>.ts        any other public file
├── entities/*.entity.ts
├── internal/                 helpers nothing outside the module uses
└── __tests__/                the module's own specs
```

A module that grew from two features keeps the second as a subfolder with the same shape:
`api/tables/party`, `api/profile/achievements`. `api/admin` is cut by area (`people/`, `staff/`,
`reports/`, `play/`, `overview/`, `notices/`, `vault/`, `shop/`, `markets/`, `minters/`,
`system/`), each with its service and its part of the admin port; `admin.port.ts` builds the
shared helpers once and spreads every area's part.

Modules: `meta`, `auth`, `devices`, `profile`, `friends`, `notifications`, `chat`, `groups`,
`channels`, `calls`, `games`, `tables`, `matches`, `shop`, `vault`, `donations`, `markets`,
`nfts`, `support`, `admin`, and two without routes of their own (the staff reach them
through `/admin`): `system` (system players) and `reconcile` (the books against the chain).

## Why two public surfaces

The frontend imports `type Api`, schema types and shared constants, so `contract.ts`, `api.ts` and
every routes, schema and types file are in the **browser's typecheck**. That program has no
`experimentalDecorators`: an entity reached from there, even as a type, fails it. A module's
`index.ts` exports its entities, so nothing browser-safe may reach an index. Hence:

- `<module>.contract.ts` re-exports only files with no entity, TypeORM or Node behind them.
- Browser-safe files (schemas, types, rules, routes, contracts) take other modules through their
  contract; server files may take either, and take the contract whenever it has what they need.
  Going through the light contract also keeps module indexes out of each other's load order, so a
  constant built at load time never reads a module that has not finished loading.

## Dependency rules

Held by review; no tool checks them:

1. A module imports another module only through its `index.ts` or `<module>.contract.ts`.
2. Schemas, types, rules, routes and contracts import other modules only through contracts.
3. Nothing reachable from `contract.ts` leads to an entity, TypeORM, `core/db` or `core/compose.ts`.
4. Nothing under `src/` imports `contract.ts`; it is the frontend's.
5. `engines/` imports nothing from `api/`, `core/db`, `core/http`, `core/compose.ts` or TypeORM.
6. `core/` imports nothing from `api/`, except `core/compose.ts` and `core/db/entities.ts`; where
   core names a module at all (`core/realtime` carries the modules' frames), it is a type, taken
   from that module's contract.

`api.ts`, `main.ts`, `app.ts`, `seeds/` and `dev/` sit above the modules and import their surfaces.
`api.ts` imports each module's routes through its contract.

## Realtime

`core/realtime` keeps the connection: the gateway (handshake, identity, budgets and floors, ping,
presence, what a socket looks at) and the hub (rooms, outboxes, presence). Frames a feature
answers are registered by its module as `FrameHandlers` (`core/realtime/handlers.ts`):
`calls.realtime.ts` (voice, sound, signal), `chat.realtime.ts` (typing), `matches.realtime.ts`
(play). Each handler says whether its frame is held to the per-type floor. `main.ts` hands them to
the gateway, and hands the hub the friends module's online-visibility policy.

## Adding a module

1. Make `api/<module>/` with `<module>.schema.ts`, `<module>.types.ts` (Infer types and the
   `<Name>Port` interface) and `<module>.routes.ts` exporting `<module>Routes(ports, session)`.
2. Write the work in `<module>.service.ts` and the port in `<module>.port.ts`
   (`create<Name>Port(deps): <Name>Port`), entities in `entities/*.entity.ts`.
3. Write `<module>.contract.ts` (the browser-safe files, explicitly) and `index.ts` (the rest,
   the entities, and `<MODULE>_ENTITIES`).
4. Name the entities in `core/db/entities.ts`, build the port in `core/compose.ts`, add the port
   to `Ports` and spread the routes in `api.ts`. Generate a migration with
   `npm run migration:new <Name>` if the entities change the schema.
5. Export what the frontend needs from `contract.ts`.
6. Put the module's specs in `api/<module>/__tests__/`; specs that cross modules go in
   `backend/tests/`.
