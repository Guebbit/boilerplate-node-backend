---
source: src/infrastructure/runtime/server-lifecycle.ts
source_sha256: 3800b44a709b2354921fea25be527055d49c86f9577343f1428da7e905f050f5
context_sha256: 56f3e2fcba450664fbdc43e93ce6738954ef8ce546e06ebbc94a63fe83cc62ab
generated_at: 2026-12-29T05:23:14.211463+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/server-lifecycle.ts

## Purpose
Orchestrates graceful shutdown and boot-failure handling for the HTTP server and its infrastructure. It sequences the stop calls that each adapter already exposes, in a fixed order and under a deadline, so a stuck teardown cannot hang the process. It has no knowledge of Express middleware or route mounting, and it doesn't know how any individual adapter stops.

## Key elements
- **`listenOn(app, port, host?)`**: Binds an Express app and resolves with the `Server` only once it is listening. It rejects on bind errors (EADDRINUSE, EACCES). Express 5 passes those errors to the same callback as success.
- **`failBoot(error, stopFunction)`**: Logs the error and runs the given teardown, ignoring any failure in it. It then always calls `process.exit(1)`, so a restart policy can act on a half-booted process.
- **`SHUTDOWN_SHARES`**: Splits `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS` between the shutdown steps:

  | Step | Share |
  |---|---|
  | `drain` | 0.3 |
  | `modules` | 0.25 |
  | `inFlight` | 0.1 |
  | `idempotency` | 0.05 |
  | `queue` | 0.2 |

  The shares sum to 0.9. The remainder is left for the cache, database and telemetry to close.
- **`closeServer(server)`**: Promisified `server.close()`.
  - It ends SSE streams via `endSseStreams()` and closes idle keep-alive connections immediately.
  - It arms an unref'd timer that calls `closeAllConnections()` after the `drain` share of the budget.
- **`shutdownInfra(server?, settleInFlight?, settleModules?)`**: Runs the teardown chain in this order:
  1. Close the server, if it exists and is listening.
  2. `stopLocaleOverrideRefresh`.
  3. `settleModules` (modules' `settle` hooks).
  4. `settleIdempotencyMarks`.
  5. `settleInFlight`.
  6. `stopJobDrain`.
  7. `stopQueue`.
  8. `stopCache`.
  9. `stopLimitsRedis`.
  10. `stopDatabase`.
  11. `shutdownAnalytics`.
  12. `shutdownTracing`.

  The doc comment says each step swallows its own failures.
- **`createShutdownHandler(stopFunction)`**: Returns a signal listener, and only the first signal runs the teardown.
  - On the first signal it calls `markServerDraining()` (readiness returns 503 and responses carry `Connection: close`).
  - It reads `NODE_SHUTDOWN_DELAY_MS` for the lame-duck delay.
  - It arms an unref'd forced-exit timer for delay plus timeout that calls `process.exit(1)`.
  - It calls `stopConsuming()` without awaiting it, and starts `stopJobDrain(0)` without awaiting it (the file view cuts off in the middle of that code).
  - Later signals are only logged and otherwise ignored.

## Relationships
- **`runtime/config.ts`**: Supplies `serverConfig()` (`NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS`, `NODE_SHUTDOWN_DELAY_MS`) and `isTestEnvironment`.
- **`adapters/logger.ts`**: Used for all shutdown and boot-failure logging.
- **Stop hooks it calls**:
  - `adapters/cache.ts`: `stopCache`.
  - `adapters/limits-redis.ts`: `stopLimitsRedis`.
  - `adapters/job-drain.ts`: `stopJobDrain`.
  - `adapters/queue.ts`: `stopConsuming` and `stopQueue`.
  - `i18n/index.ts`: `stopLocaleOverrideRefresh`.
  - `observability/analytics`: `shutdownAnalytics`.
- **`http/middlewares/idempotency.ts`**: `settleIdempotencyMarks` lets pending done-marks finish before the database closes.
- **`http/sse.ts`**: `endSseStreams` ends long-lived streams so `server.close()` can complete.
- **Other imports**: `runtime/otel-sdk` (`shutdownTracing`), `runtime/database` (`stopDatabase`) and `runtime/readiness` (`markServerDraining`).
- **`src/app.ts`, `src/app/process-boot.ts`, `src/app/worker-process.ts`**: These are graph neighbors, and presumably they wire up and call these functions (`listenOn`, `failBoot`, `createShutdownHandler`, `shutdownInfra`). This is not visible in the excerpt.

## Notes
- Keep `NODE_SHUTDOWN_DELAY_MS` plus `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS` below the orchestrator's own grace period. Otherwise the platform SIGKILLs the container before the forced-exit timer fires.
- The forced-exit timer is armed before the delay, so it covers the delay plus the teardown budget.
- The delay exists so a load balancer sees the 503 readiness response and stops routing here before the listener closes.
- `shutdownInfra` accepts an optional `server`, for CLIs that boot without listening.
- The ordering is deliberate. The queue stops before the cache so a running job can't reopen a closed cache connection. Analytics and tracing go last so they capture the teardown that precedes them.
- `stopConsuming()` is not awaited because the broker's cancel reply can stall. `stopQueue` cancels again later as a backstop.
- Further docs are referenced at `docs/operate/health-checks.md#shutting-down-behind-a-load-balancer`.
