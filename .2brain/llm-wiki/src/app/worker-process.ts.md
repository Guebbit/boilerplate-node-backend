---
source: src/app/worker-process.ts
source_sha256: 70f8f0a97e7955ce7560384dd02d2f76d1331ce6e2a581d5a2c85973bdbad33f
context_sha256: 86b1f76be11812faab4388309af8692b51637b34bd76eb921fb42a7e0a1e7820
generated_at: 2026-12-14T10:28:13.305651+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/worker-process.ts

## Purpose
Defines the worker process: it consumes jobs from the broker (sending emails, processing images, delivering webhooks). The web process only publishes jobs. Each `worker` service runs one copy. The worker also exposes a small HTTP listener for the container health check and the Prometheus scrape (port `NODE_WORKER_PORT`). It does not serve API routes, run the scheduler (`cron` does), or hold the rate-limit store.

## Key elements
- `WorkerInstance` — interface returned by `createWorker`:
  - `boot()` connects and binds every consumer, without opening the listener.
  - `start()` runs `boot`, then opens the listener and resolves with the `Server`.
  - `stop()` shuts down gracefully: stops consuming, lets running jobs settle, closes the stores.
- `createWorker()` — the exported factory. It is synchronous and calls `registerModules(enabledModules, APP_CONFIG_SLICES)`. Connecting and consuming wait for `boot`/`start`. It tracks the opened `Server` in a closure variable and logs `Worker listening on port …` once bound.
- `createWorkerApp()` (private) — builds the Express app:
  - `helmet()` and a `Cache-Control: no-store` header on every response.
  - `GET /livez`, which returns plain-text `ok`.
  - Each module's `workerMounts` (`basePath` and `routes`), mounted in order.
  - A final handler that returns the API's problem-details 404 via `rejectResponse(response, 404)`.
- `bootWorker()` (private) — runs `bootProcess()`, then `registerWorkers()`, so consumers bind last.

## Relationships
- `./process-boot` — supplies `bootProcess` (shared with the web process) and `createStop`, which builds `stop` from the active server, the enabled modules and a reset callback.
- `./workers` — `registerWorkers` binds the queue consumers after boot.
- `./config` — `APP_CONFIG_SLICES` is passed to `registerModules`.
- `src/modules.ts` — `enabledModules` provides the modules to register, their `workerMounts`, and the modules passed to `createStop`.
- `@kernel/registry` — `registerModules`.
- `@infrastructure/runtime/config` — `serverConfig().NODE_WORKER_PORT` gives the listener port.
- `@infrastructure/runtime/server-lifecycle` — `listenOn` opens the listener.
- `@infrastructure/http/response` — `rejectResponse` produces the 404.
- `@infrastructure/adapters/logger` — logs the listening message.
- Tests: `tests/unit/app/worker-process.test.ts` covers this file. `tests/unit/scripts/ops/reencrypt.test.ts` is also linked in the graph, but this file does not show how.

## Notes
- Order matters. Modules register in `createWorker`, `bootProcess` runs next, and consumers bind last. A job taken before i18n is up would render a translation key instead of a sentence.
- The listener binds on every interface, not loopback, so the scraper can reach it over the network. The only routes are the liveness probe and the token-guarded scrape.
- `/livez` reports that the process answers, never the state of a dependency.
- The worker app has no session, rate limit or locale middleware.
- `boot` is exposed separately from `start` so consumers can be bound without opening the listener.
