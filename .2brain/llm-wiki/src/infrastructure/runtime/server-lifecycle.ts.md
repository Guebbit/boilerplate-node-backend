---
source: src/infrastructure/runtime/server-lifecycle.ts
source_sha256: 3800b44a709b2354921fea25be527055d49c86f9577343f1428da7e905f050f5
context_sha256: 9de3ddeed0c8ce9c39ceb5bf01674c7ac4b2b3dcdc248dfb957fc289d31b4e65
generated_at: 2026-12-24T23:32:07.910076+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/server-lifecycle.ts

## Purpose
Graceful shutdown orchestration. It closes the HTTP server and tears down infrastructure in a fixed order, with a deadline so a stuck teardown can't hang the process. It doesn't know how any adapter stops. It only sequences the stop calls each adapter already exposes.

## Key elements
- **`listenOn(app, port, host?)`**: Binds an Express app and resolves with the `Server` once it is listening. It rejects on bind errors (EADDRINUSE, EACCES), which Express 5 passes to the same callback as success.
- **`failBoot(error, stopFunction)`**: Logs the error, runs the teardown (swallowing its failure), then calls `process.exit(1)`. Exiting lets a restart policy act on a half-booted process.
- **`SHUTDOWN_SHARES`**: Splits `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS` into per-step shares:
  - `drain` 0.3
  - `modules` 0.25
  - `inFlight` 0.1
  - `idempotency` 0.05
  - `queue` 0.2

  The shares sum to less than 1 on purpose. The remainder is left for the cache, database and telemetry to close.
- **`closeServer(server)`**: Promisifies `server.close()`. It ends SSE streams first (`endSseStreams`) and closes idle keep-alive connections. A timer, `unref`'d, calls `closeAllConnections()` once the `drain` share of the budget has passed.
- **`shutdownInfra(server?, settleInFlight?, settleModules?)`**: Runs the teardown chain in this order:
  1. Close the server, if it is listening.
  2. `stopLocaleOverrideRefresh`.
  3. `settleModules` (modules' `settle` hooks).
  4. `settleIdempotencyMarks`.
  5. `settleInFlight` (the caller's own in-flight work).
  6. `stopJobDrain`.
  7. `stopQueue`.
  8. `stopCache`.
  9. `stopLimitsRedis`.
  10. `stopDatabase`.
  11. `shutdownAnalytics`.
  12. `shutdownTracing`.

  Per the doc comment, each step swallows its own failures.
- **`createShutdownHandler(stopFunction)`**: Returns a signal listener. Only the first signal starts the sequence, and later ones are logged and ignored. On the first signal it:
  - calls `markServerDraining()`;
  - arms a forced-exit timer, `unref`'d, that logs and calls `process.exit(1)` after `NODE_SHUTDOWN_DELAY_MS + NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS`;
  - calls `stopConsuming()` without awaiting it.

  The part of the handler that runs after the delay is cut off in the source I was given, so it isn't covered here.

## Relationships
- **`adapters/logger`**: Used to log boot failures and shutdown progress.
- **`adapters/cache`, `adapters/limits-redis`, `adapters/job-drain`, `adapters/queue`**: Their `stopCache`, `stopLimitsRedis`, `stopJobDrain`, `stopQueue` and `stopConsuming` functions are called by the teardown.
- **`i18n/index`**: `stopLocaleOverrideRefresh` is called after the server drains.
- **`http/middlewares/idempotency`**: `settleIdempotencyMarks` waits for pending done-marks before the database closes.
- **`http/sse`**: `endSseStreams` ends open SSE streams during `closeServer`.
- **Other runtime and observability modules** (`runtime/database`, `runtime/readiness`, `runtime/config`, `runtime/otel-sdk`, `observability/analytics`): These supply `stopDatabase`, `markServerDraining`, the timeout and delay settings, and the tracing and analytics shutdown.
- **`src/app.ts`, `src/app/process-boot.ts`, `src/app/worker-process.ts`**: These are graph neighbors, presumably the callers that wire boot and shutdown. The visible code doesn't show how they use this file. The doc comments do refer to `createApp()`'s `stop`, which is the teardown `failBoot` normally receives.
- **`k8s/base/app.yaml`, `worker.yaml`, `worker-heavy.yaml`**: The doc comment says the shutdown delay plus the timeout must stay below the orchestrator's grace period, or the container is SIGKILLed before the forced-exit timer fires.

## Notes
- Teardown order matters. The queue stops before the cache, because a running job would otherwise reopen the cache connection that was just closed. Analytics and tracing go last so they capture the teardown above them.
- The shutdown delay (lame-duck period) lets a load balancer see the 503 from `/readyz` before the listener closes.
- The forced-exit timer is armed before the delay, so it covers the delay plus the teardown budget.
- `stopConsuming()` is deliberately not awaited, because the broker's cancel reply can stall. `stopQueue` cancels again later.
- Some log calls carry `Stryker disable` comments, which exclude them from mutation testing.
