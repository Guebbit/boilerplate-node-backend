---
source: src/infrastructure/runtime/readiness.ts
source_sha256: 410f988f15ecfd838ce3d03f72bd81d5cbc61a9977fe1880e89e5e2faf598409
context_sha256: 7584e099229abd85b5156f89a425d0cf3ecb589b403714b8d966d254705e1629
generated_at: 2026-12-19T06:15:10.548918+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/readiness.ts

## Purpose
Holds the process-level state that `GET /readyz` reads. That state is whether the process has finished booting, whether it has started draining for shutdown, and whether the database connection is live. It is separate from `server-lifecycle.ts`, which sequences the stop steps but exposes no queryable state. This file is the synchronous read side for HTTP handlers. Its only I/O is reading a Mongoose property.

## Key elements
- **`phase`** (module-private): `'booting' | 'listening' | 'draining'`. It starts as `'booting'` and only moves forward.
- **`markServerListening()`**: moves `booting` to `listening`. It does nothing in any other phase.
- **`markServerDraining()`**: sets the phase to `draining` unconditionally.
- **`isServerDraining()`**: returns whether a shutdown signal has arrived (the phase is `draining`).
- **`isServerReady()`**: reports ready only when the phase is `listening` and `connection.readyState` equals `mongoose.ConnectionStates.connected`. This is the whole `GET /readyz` decision.

## Relationships
- **`src/app.ts`**: `createApp()`'s `start` calls `markServerListening()` right after `listenOn` resolves.
- **`server-lifecycle.ts`**: `createShutdownHandler` calls `markServerDraining()` before teardown starts.
- **`connection-close.ts`**: the `closeWhileDraining` middleware calls `isServerDraining()` on each response. It uses the result to tell clients not to reuse their connection.
- **`src/app/system-routes.ts`**: the readiness endpoint is the consumer of `isServerReady()`.
- **`database.ts`**: supplies the Mongoose `connection` whose `readyState` is checked.
- **`sse.ts`**: appears as a graph neighbor. The file content shows no direct interaction.
- **Tests**: `tests/unit/infrastructure/runtime/readiness.test.ts` covers this module directly. Contract, integration and fuzz tests exercise it through the app.

## Notes
- `markServerListening` deliberately moves only `booting`. A shutdown signal can arrive during boot. If boot then finished within `NODE_SHUTDOWN_DELAY_MS`, an unconditional set would flip a draining process back to ready, and `/readyz` would return 200 on a closing process.
- While draining, `GET /readyz` returns 503. The listener stays open for `NODE_SHUTDOWN_DELAY_MS` so probes can observe this.
- `isServerReady()` is false during both `booting` and `draining`, whatever the database state. A load balancer therefore sees both ends of the process lifecycle.
- The state is module-level, so there is one phase per process.
