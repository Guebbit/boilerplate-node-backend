---
source: src/infrastructure/runtime/readiness.ts
source_sha256: 410f988f15ecfd838ce3d03f72bd81d5cbc61a9977fe1880e89e5e2faf598409
context_sha256: 1c8bc0b27f7273b8b9e9bebed26c380e4c0ed6cfeacbb4011e2b37a43863ee4d
generated_at: 2026-12-14T08:04:15.458065+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/readiness.ts

## Purpose
Holds the process-level state that `GET /readyz` reads: whether the process is still booting, listening, or draining for shutdown, and whether the Mongoose connection is currently up. It is separate from `server-lifecycle.ts`, which sequences the stop steps but exposes no queryable state. This file is the synchronous read side for HTTP handlers and does no I/O beyond reading a Mongoose property.

## Key elements
- `ServerPhase` (internal type): `'booting' | 'listening' | 'draining'`. The module-level `phase` starts as `'booting'`, and the phases are meant to move only forward.
- `markServerListening()`: moves `booting` to `listening`. It is a no-op in any other phase.
- `markServerDraining()`: sets the phase to `draining` unconditionally. It is called when a shutdown signal is received.
- `isServerDraining()`: returns whether a shutdown signal has arrived (phase is `draining`).
- `isServerReady()`: reports ready only when the phase is `listening` and `connection.readyState` equals `mongoose.ConnectionStates.connected`. This is the whole `/readyz` decision.

## Relationships
- `src/app.ts`: `createApp()`'s `start` calls `markServerListening()` once, right after `listenOn` resolves.
- `src/infrastructure/runtime/server-lifecycle.ts`: `createShutdownHandler` calls `markServerDraining()` before teardown starts.
- `src/infrastructure/runtime/database.ts`: provides the `connection` whose `readyState` is checked.
- `src/infrastructure/http/middlewares/connection-close.ts`: `closeWhileDraining` calls `isServerDraining()` on each response to tell clients not to reuse their connection.
- `src/app/system-routes.ts`: this is the likely `/readyz` handler and consumer of `isServerReady()`. The file's own docs say `/readyz` reads this state.
- `src/infrastructure/http/sse.ts` appears in the graph, but this file does not show how it uses readiness.
- The listed tests cover this module directly (`tests/unit/infrastructure/runtime/readiness.test.ts`, `shutdown-signal.test.ts`) or through the health and system endpoints (`app-health`, `contract/system`, and the fuzz tests).

## Notes
- `markServerListening()` deliberately only moves `booting`. If a shutdown signal arrives during boot and boot finishes inside `NODE_SHUTDOWN_DELAY_MS`, an unconditional set would flip a draining process back to ready, and `/readyz` would return 200 on a closing process.
- `/readyz` answers 503 while draining. The listener stays open for `NODE_SHUTDOWN_DELAY_MS` so probes can see the 503.
- `booting` and `draining` both report not ready regardless of database state. Load balancers therefore see both ends of the process lifecycle, not only a failure mid-run.
- The state is a module-level singleton, so it is shared per process.
