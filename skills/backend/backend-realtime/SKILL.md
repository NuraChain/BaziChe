---
name: backend-realtime
description: Use when adding or changing a WebSocket frame, a frame handler, the hub, presence, calls or voice over the socket, or a live notice sent after a write: how frames are parsed, limited, handled and sent.
---

# Realtime

One WebSocket per player on `/ws`, attached to the HTTP server in `backend/src/start/http.ts` (`attachRealtime`,
`core/realtime/gateway.ts`). The wire is `nura-rt/v1` (`REALTIME_WIRE`).

## The pieces (`backend/src/core/realtime/`)

| File | Holds |
|---|---|
| `frames.ts` | `ClientFrame` and `ServerFrame` unions, `SHAPES` (allowed keys per client frame), `parseClientFrame`, the limits (`FRAME_FLOORS`, `FRAME_BUDGETS`, `BUDGET_WINDOW_MS`), the server-frame builders (`hello`, `presence`, `typing`, `game`, `refused`, `pong`, ...) |
| `handlers.ts` | `FrameHandler<T>` = `{ floored, handle(connection, frame, { hub, inLine }) }`, `FrameHandlers` |
| `hub.ts` | `createHub`: connections, rooms, presence, calls, `closeAll` on shutdown |
| `live.ts` | `WriteListener`: what a write tells the sockets (`chatChanged`, `selfChanged(userId, 'notifications' | ...)`) |
| `admit.ts` | the handshake gate: origin and session cookie (per-address metering is the proxy's) |
| `limits.ts` | `SOCKETS_MOST` (4000, the process's memory) and `SOCKETS_PER_ACCOUNT` (16) |
| `rooms.ts` | room names, e.g. `CALL_ROOM` |

The handlers live with their module: `api/calls/calls.realtime.ts`, `api/chat/chat.realtime.ts`,
`api/matches/matches.realtime.ts` (`callFrames()`, `chatFrames()`, `matchFrames(ports, log)`).

## A new client frame

1. Add the variant to `ClientFrame` in `frames.ts`.
2. Add its allowed keys to `SHAPES` and its branch in `parseClientFrame`. Parsing is strict (an unknown key is
   refused) and never throws; `SHAPES` has a null prototype, so `toString` is not a frame type.
3. Limit it: a floor in `FRAME_FLOORS` (too many too fast count as faults) or a budget per window in
   `FRAME_BUDGETS`. Frames that carry audio, signalling or a move are not floored.
4. Handle it in the module's `<m>.realtime.ts`; work that must keep order goes through `inLine`. Hub methods it
   needs are added to `Hub` in `hub.ts`.
5. A new module's frames: spread them in `start/http.ts` and in `core/realtime/tests/realtime.socket.spec.ts`.

## A new server frame or live notice

- A builder in `frames.ts`, e.g. `typing = (n, who, id) => ({ v: 1, t: 'typing', ... })`, and the variant in
  `ServerFrame`.
- Telling clients after a write goes through the `WriteListener` (`live.ts`), wired in `core/compose.ts`; the
  hub turns it into nudges.
- The frame types are part of `backend/src/contract.ts`; the frontend's realtime client reads them.

## Timing the proxy must allow

Heartbeat every 15 s, 10 s for the pong (`gateway.ts`), so the proxy's read timeout on `/ws` is 60 s
(`docs/operations/self-hosting.md`).

## What catches a mistake

- `core/realtime/tests/realtime-frames.spec.ts`: parsing, shapes, limits, the handshake gate.
- `core/realtime/tests/realtime-hub.spec.ts`: the hub.
- `npm run backend:test:ws`: the socket suite on a real port (`--mode socket`), one file at a time.
