---
name: backend-engines
description: Use when changing a game's rules, its wire schema or its AI player under backend/src/engines, or adding a new game: the Engine contract, what keeps rules pure, and every place a game is registered.
---

# Game engines

`backend/src/engines/`: `ludo`, `hokm`, `backgammon`, `poker`, `chess`, plus `shared/` (the contract, cards,
randomness) and `ai/` (the agents' runtime).

## The contract (`engines/shared/engine.ts`, `Engine<S, A>`)

`create`, `parse`, `forfeit`, `apply`, `legal`, `turnOf`, `autoplay`, `finish`, `standings`, `sideOf`,
`engagement`, `turnKey`, `view`, `log`, `tally`, `points` (and optional `drawable`, `bank`, `pause`, `concede`).

- **`apply` never throws.** A move that is not allowed answers `{ ok: false, reason }`.
- **Every state carries a top-level `rev`.** A database CHECK holds `state->>'rev'` equal to the `rev` column.
- **Randomness comes in as a value.** `Draws` (`die(sides)`, optional `shuffle`) is made on the server by
  `shared/randomness-server.ts`, or `shared/fair.ts` for staked games.
- **`view` and `log` are per seat.** Hidden information never goes into a payload for a seat that may not see it.

## A game's layout (`engines/<game>/`)

- `rules/`: the pure rules (`engine.ts`, `state.ts`, ...).
- `<game>.engine.ts`: the adapter that implements `Engine`.
- `<game>.schema.ts`: the board, log and play wire schemas.
- `ai/`: its agent. `tests/`.

**Rules are pure.** `engines/ludo/tests/ludo-purity.spec.ts` reads every `<game>/rules/*.ts` and
`shared/cards.ts` as text and refuses `node:`, `typeorm`, `@azerothjs/`, `Math.random`, `Date.now`,
`performance.now`, `new Date`, `crypto`, `process.` and `getRandomValues`.

## AI

- `engines/ai/agent.ts`: `Agent { id, version, decide(ask) }`; agents are pure and synchronous, their only
  randomness `ask.random` (seeded), within a time budget. `OPENNESS` marks a game `open` (the agent sees the
  state) or `hidden` (it sees only its seat's view and log). `AI_ENGINES` is the AI side's own engine list, so
  the worker never loads the database.
- `engines/ai/agents.ts`: `AGENTS`. They run in a worker thread (`worker.ts`, `brain.ts`, `runtime.ts`), wired in
  `core/compose/games.ts`; `api/matches/matches.ai-source.ts` feeds them.

## How matches use them

`ENGINES` in `api/matches/matches.service.ts`; `createMatchService(db, achieve, engines = ENGINES, ...)` takes
the list, so a spec can pass a fixture engine.

## A new game

1. `rules/`, `<game>.engine.ts`, `<game>.schema.ts`.
2. Its schemas in the unions in `engines/engines.schema.ts`.
3. `ENGINES` in `api/matches/matches.service.ts`.
4. `AI_ENGINES` and `OPENNESS` (`engines/ai/agent.ts`), `AGENTS` (`engines/ai/agents.ts`).
5. A `GAME_SEEDS` entry in `api/games/games.seeds.ts`.
6. A `BOUND` entry in `engines/shared/tests/engine-contract.spec.ts`, which plays seeded whole games of every
   engine and format.
7. Its refusal words in `api/matches/matches.refusals.ts`.
8. The engine's pieces the frontend shows go out through `backend/src/contract.ts`.

## What catches a mistake

- `engines/shared/tests/engine-contract.spec.ts`, each game's `tests/`, `ludo-purity.spec.ts`.
- Whole-game AI specs are slow and time out first on a loaded machine (`engines/ai/tests/ai-games.spec.ts`,
  `engines/backgammon/tests/ai-backgammon.spec.ts`, `engines/chess/tests/ai-chess.spec.ts`). Run one alone
  before calling it broken: `cd backend && npx vitest run <path>`.
