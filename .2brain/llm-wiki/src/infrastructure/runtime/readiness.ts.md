---
source: src/infrastructure/runtime/readiness.ts
source_sha256: 410f988f15ecfd838ce3d03f72bd81d5cbc61a9977fe1880e89e5e2faf598409
context_sha256: 7584e099229abd85b5156f89a425d0cf3ecb589b403714b8d966d254705e1629
generated_at: 2026-12-19T04:40:12.498718+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/readiness.ts

## Purpose
Holds the process-lifecycle state that `GET /readyz` reads: whether the process has finished booting, whether it has started draining for shutdown, and whether the database connection is live. It is the synchronous read side for HTTP handlers. `server-lifecycle.ts` sequences the stop steps but exposes no queryable state. The only "I/O" here is a Mongoose property read.

## Key elements
- `ServerPhase` (internal type): `'booting' | 'listening' | 'draining'`. A process only moves forward through these.
- `phase` (module-level, not exported): starts as `'booting'`.
- `markServerListening()`: moves `booting` to `listening`. It does nothing in any other phase.
- `markServerDraining()`: sets `draining` unconditionally.
- `isServerDraining()`: reports whether the phase is `draining`.
- `isServerReady()`: reports ready only when the phase is `listening` and `connection.readyState === mongoose.ConnectionStates.connected`.

## Relationships
- **`src/app.ts`**: `createApp()`'s `start` calls `markServerListening` right after `listenOn` resolves.
- **`src/infrastructure/runtime/server-lifecycle.ts`**: `createShutdownHandler` calls `markServerDraining` before teardown starts.
- **`src/infrastructure/runtime/database.ts`**: supplies the `connection` whose `readyState` `isServerReady` checks.
- **`src/infrastructure/http/middlewares/connection-close.ts`**: `closeWhileDraining` calls `isServerDraining` on each response to tell clients not to reuse their connection.
- **`src/app/system-routes.ts`**: this is the `/readyz` route layer. `isServerReady` is described as `GET /readyz`'s whole decision.
- **Tests**: `tests/unit/infrastructure/runtime/readiness.test.ts` is the direct unit test. Other listed tests cover the system contract, health, fuzz, SSE and shutdown-signal behavior.

## Notes
- `markServerListening` deliberately changes `booting` only. If a shutdown signal arrives during boot and boot finishes within `NODE_SHUTDOWN_DELAY_MS`, an unconditional set would flip a draining process back to ready. `/readyz` would then return 200 on a process that is closing.
- `booting` and `draining` both make `isServerReady` return `false` whatever the database state, so a load balancer sees both ends of the lifecycle.
- After draining starts, `/readyz` answers 503. The listener stays open for `NODE_SHUTDOWN_DELAY_MS` so probes can observe this.
- State is a plain module variable, so there is one phase per process. No reset function is exported.
