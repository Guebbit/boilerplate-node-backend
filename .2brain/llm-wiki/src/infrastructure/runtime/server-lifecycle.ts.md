---
source: src/infrastructure/runtime/server-lifecycle.ts
source_sha256: 3800b44a709b2354921fea25be527055d49c86f9577343f1428da7e905f050f5
context_sha256: 56f3e2fcba450664fbdc43e93ce6738954ef8ce546e06ebbc94a63fe83cc62ab
generated_at: 2026-12-14T10:56:14.740334+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/server-lifecycle.ts

## Purpose
Orchestrates graceful shutdown and failed-boot handling. It sequences the stop calls that each infrastructure adapter already exposes, closes the HTTP server first and then tears down infra in a fixed order, under a deadline so a stuck teardown cannot hang the process. It does not know how any individual adapter stops.

## Key elements
- `listenOn(app, port, host?)`: wraps Express 5 `app.listen` in a promise. It resolves with the `Server` once listening and rejects on bind errors (EADDRINUSE, EACCES), which Express passes to the same callback as success.
- `failBoot(error, stopFunction)`: logs the error, runs the teardown and ignores its failure, then calls `process.exit(1)`. It exits so a restart policy can act on a half-started process.
- `SHUTDOWN_SHARES`: fractions of `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS` given to each step: `drain` 0.3, `modules` 0.25, `inFlight` 0.1, `idempotency` 0.05, `queue` 0.2. They sum to less than 1, which leaves time for the cache, database and telemetry to close.
- `closeServer(server)`: calls `server.close()` and closes idle keep-alive sockets. It first calls `endSseStreams()`. A timer set to the `drain` share then calls `closeAllConnections()`; the timer is `unref`'d and cleared when close completes.
- `shutdownInfra(server?, settleInFlight?, settleModules?)`: runs the teardown chain in this order:
  1. Close the server, only if it is listening.
  2. `stopLocaleOverrideRefresh`.
  3. `settleModules`.
  4. `settleIdempotencyMarks`.
  5. `settleInFlight`.
  6. `stopJobDrain`.
  7. `stopQueue`.
  8. `stopCache`.
  9. `stopLimitsRedis`.
  10. `stopDatabase`.
  11. `shutdownAnalytics`.
  12. `shutdownTracing`.
- `createShutdownHandler(stopFunction)`: returns a signal listener. Only the first signal starts teardown; later signals are logged and ignored. On the first signal it:
  - calls `markServerDraining()`, so `/readyz` answers 503 and responses carry `Connection: close`;
  - arms an `unref`'d forced-exit timer for `NODE_SHUTDOWN_DELAY_MS + NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS` that calls `process.exit(1)`;
  - calls `stopConsuming()` without awaiting it, catching any error;
  - calls `stopJobDrain(0)` without awaiting it, to stop the held-job loops claiming new work.

## Relationships
- Reads `serverConfig()` and imports `isTestEnvironment` from `src/infrastructure/runtime/config.ts`. The timeout and delay values come from there.
- Calls the adapters' stop functions: `src/infrastructure/adapters/cache.ts` (`stopCache`), `src/infrastructure/adapters/limits-redis.ts` (`stopLimitsRedis`), `src/infrastructure/adapters/job-drain.ts` (`stopJobDrain`), `src/infrastructure/adapters/queue.ts` (`stopConsuming`, `stopQueue`). Logging goes through `src/infrastructure/adapters/logger.ts`.
- Calls `settleIdempotencyMarks` from `src/infrastructure/http/middlewares/idempotency.ts`, `endSseStreams` from `src/infrastructure/http/sse.ts`, `stopLocaleOverrideRefresh` from `src/infrastructure/i18n/index.ts` and `shutdownAnalytics` from `src/infrastructure/observability/analytics/index.ts`.
- Also imports `shutdownTracing` (`runtime/otel-sdk`), `stopDatabase` (`runtime/database`) and `markServerDraining` (`runtime/readiness`).
- The `src/app.ts`, `src/app/process-boot.ts` and `src/app/worker-process.ts` neighbors are not visible in the provided content. Their use of these exports is not confirmed here. The docs describe `createApp()`'s own `stop` as the normal argument to `failBoot`, and a closure over `shutdownInfra` as the normal argument to `createShutdownHandler`.

## Notes
- Keep the delay plus the timeout below the orchestrator's grace period. Otherwise the platform sends SIGKILL mid-drain and the forced-exit timer never fires.
- The forced-exit timer is armed before the lame-duck delay, so it covers both the delay and the teardown budget.
- Each teardown step is documented as swallowing its own failures, so a broken Redis cannot stop the database from closing.
- The order is deliberate:
  - The queue stops before the cache, because a running job could otherwise reopen the closed cache connection.
  - Idempotency marks settle before the database closes, so a done-mark is not cut mid-write.
  - Analytics and tracing close last so they capture the teardown.
- `shutdownInfra` works without a server, for CLIs that boot without listening.
