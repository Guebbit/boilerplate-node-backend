---
source: src/infrastructure/runtime/readiness.ts
source_sha256: 410f988f15ecfd838ce3d03f72bd81d5cbc61a9977fe1880e89e5e2faf598409
context_sha256: 1c8bc0b27f7273b8b9e9bebed26c380e4c0ed6cfeacbb4011e2b37a43863ee4d
generated_at: 2026-12-14T10:55:54.364201+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/readiness.ts

## Purpose
Holds the process-level state that `GET /readyz` reads: whether the process is still booting, is listening, or has started draining for shutdown, plus whether the database connection is live. It is the synchronous, queryable counterpart to `server-lifecycle.ts`, which sequences the stop steps but exposes no state. Its only "I/O" is a Mongoose property read.

## Key elements
- `ServerPhase` (internal type): `'booting' | 'listening' | 'draining'`. A process only moves forward through these. The module-level `phase` starts at `'booting'`.
- `markServerListening()`: moves `booting` to `listening`. It does nothing in any other phase.
- `markServerDraining()`: sets the phase to `draining` unconditionally.
- `isServerDraining()`: reports whether the phase is `draining`.
- `isServerReady()`: reports ready only when the phase is `listening` and `connection.readyState === mongoose.ConnectionStates.connected`.

## Relationships
- `src/infrastructure/runtime/database.ts`: supplies the `connection` whose `readyState` is checked in `isServerReady`.
- `src/app.ts`: `createApp()`'s `start` calls `markServerListening` once, right after `listenOn` resolves.
- `src/infrastructure/runtime/server-lifecycle.ts`: `createShutdownHandler` calls `markServerDraining` before teardown starts.
- `src/app/system-routes.ts`: this is the `/readyz` handler layer. It is presumably the caller of `isServerReady`, though the file doesn't name it.
- `src/infrastructure/http/middlewares/connection-close.ts`: `closeWhileDraining` calls `isServerDraining` on each response to tell clients not to reuse their connection.
- `src/infrastructure/http/sse.ts`: related through the dependency graph. The file's content shows no direct interaction.
- Tests: `tests/unit/infrastructure/runtime/readiness.test.ts` covers the module directly. The contract, integration, fuzz and shutdown-signal tests are neighbors in the graph and exercise it indirectly.

## Notes
- `markServerListening` only acts from `booting`. A shutdown signal can arrive during boot, and if boot then finishes within `NODE_SHUTDOWN_DELAY_MS`, an unconditional set would flip a draining process back to ready. `/readyz` would then return 200 on a closing process.
- `booting` and `draining` both make `isServerReady` return `false` regardless of database state. A load balancer therefore sees both ends of the process lifecycle, not only mid-run failures.
- After `markServerDraining`, `/readyz` answers 503. The listener stays open for `NODE_SHUTDOWN_DELAY_MS` so probes can observe that.
- The phase is module-level state with no reset function in this file.
