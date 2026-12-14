---
source: src/infrastructure/runtime/server-lifecycle.ts
source_sha256: 3800b44a709b2354921fea25be527055d49c86f9577343f1428da7e905f050f5
context_sha256: 56f3e2fcba450664fbdc43e93ce6738954ef8ce546e06ebbc94a63fe83cc62ab
generated_at: 2026-12-14T08:04:26.440917+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/server-lifecycle.ts

## Purpose
Graceful shutdown orchestration. It closes the HTTP server and tears down infrastructure in a fixed order, under a deadline so a stuck teardown cannot hang the process. It only sequences the stop calls each adapter already exposes. It does not know how any adapter stops, and it is decoupled from Express middleware and route mounting.

## Key elements
- `listenOn(app, port, host?)`: Promise wrapper around `app.listen`. It rejects on bind errors (EADDRINUSE, EACCES), which Express 5 passes to the same callback as success.
- `failBoot(error, stopFunction)`: logs the error, runs the teardown (ignoring its failure), then `process.exit(1)`. Exiting lets a restart policy act on a process that connected to Mongo but never listened.
- `SHUTDOWN_SHARES`: fractions of `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS` given to each step: `drain` 0.3, `modules` 0.25, `inFlight` 0.1, `idempotency` 0.05, `queue` 0.2. They sum to less than 1 on purpose, leaving time for cache, database and telemetry to close.
- `closeServer(server)`: ends SSE streams, calls `server.close()`, and closes idle keep-alive connections at once. An unref'd timer calls `closeAllConnections()` after the `drain` share.
- `shutdownInfra(server?, settleInFlight?, settleModules?)`: runs the teardown chain in this order:
  1. Close the server, if it is listening.
  2. Stop the locale override refresh.
  3. `settleModules`, with the `modules` budget.
  4. Settle idempotency marks.
  5. `settleInFlight`, with the `inFlight` budget.
  6. Stop job drain.
  7. Stop the queue.
  8. Stop the cache.
  9. Stop limits Redis.
  10. Stop the database.
  11. Shut down analytics.
  12. Shut down tracing.
- `createShutdownHandler(stopFunction)`: returns a signal listener. The first signal starts shutdown and later signals are logged and ignored. On the first signal it:
  - calls `markServerDraining()`;
  - arms an unref'd forced-exit timer that exits with code 1 after `NODE_SHUTDOWN_DELAY_MS + NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS`;
  - fires `stopConsuming()` without awaiting it.

  The rest of the handler is not shown here.

## Relationships
- `src/infrastructure/runtime/config.ts`: supplies `serverConfig()` (shutdown timeout and delay) and `isTestEnvironment`.
- `src/infrastructure/adapters/*`: `cache` (`stopCache`), `limits-redis` (`stopLimitsRedis`), `job-drain` (`stopJobDrain`), `queue` (`stopConsuming`, `stopQueue`) and `logger` are the stop hooks and logger it calls.
- `src/infrastructure/http/sse.ts`: `endSseStreams` ends long-lived streams before the server closes.
- `src/infrastructure/http/middlewares/idempotency.ts`: `settleIdempotencyMarks` finishes pending done-marks before the database closes.
- `src/infrastructure/i18n/index.ts`: `stopLocaleOverrideRefresh` stops the locale override refresh. `overrides.ts` is a graph neighbor of the i18n side.
- `src/infrastructure/observability/analytics/index.ts`: `shutdownAnalytics` runs near the end.
- `src/app.ts`, `src/app/process-boot.ts`, `src/app/worker-process.ts`: neighbors in the graph. The comments name `createApp()`'s `stop` as the usual `failBoot` argument and a closure over `shutdownInfra` as the usual handler argument.
- It also imports `otel-sdk`, `database` and `readiness` from `runtime/`, which are not in the neighbor list.
- `package.json`: a graph neighbor. No interaction is visible in the shown content.

## Notes
- Keep `NODE_SHUTDOWN_DELAY_MS` plus `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS` below the orchestrator's grace period. Otherwise the platform SIGKILLs the container before the forced-exit timer fires.
- The delay lets a load balancer see `/readyz` return 503 and stop routing before the listener closes.
- Each step swallows its own failures, so one broken store (for example Redis) does not stop the database from closing.
- Order matters. The queue stops before the cache, because a running job would reopen the closed cache connection. Idempotency marks settle before the database closes. Analytics and tracing go last so they capture the teardown.
- `shutdownInfra` can run with no server, for example from a CLI that boots without listening.
- Docs: `docs/operate/health-checks.md#shutting-down-behind-a-load-balancer`.
