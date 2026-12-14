---
source: src/app/worker-process.ts
source_sha256: 70f8f0a97e7955ce7560384dd02d2f76d1331ce6e2a581d5a2c85973bdbad33f
context_sha256: 86b1f76be11812faab4388309af8692b51637b34bd76eb921fb42a7e0a1e7820
generated_at: 2026-12-14T07:37:49.469945+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/worker-process.ts

## Purpose
Defines the worker process: the per-`worker`-service entry that consumes jobs from the broker (sending emails, digesting images, delivering webhooks). The web process only publishes jobs. It also runs a small HTTP listener for the container health check and the Prometheus scrape. It does not serve the API's routes, run the scheduler (`cron` does) or hold the rate-limit store.

## Key elements
- `WorkerInstance` — the interface returned by `createWorker`:
  - `boot()` connects and binds every consumer without opening the listener.
  - `start()` runs `boot`, then opens the listener and resolves with the `Server`.
  - `stop()` shuts down gracefully.
- `createWorker()` — synchronous factory. It calls `registerModules(enabledModules, APP_CONFIG_SLICES)` immediately. Connecting and consuming wait for `boot`/`start`.
- `createWorkerApp()` (private) — builds the Express app:
  - `helmet()`, plus `Cache-Control: no-store` on every response.
  - `GET /livez` returns `ok` as plain text.
  - Each module's `workerMounts` (`basePath` and `routes`), mounted in order.
  - A fallback that sends `rejectResponse(response, 404)`.
- `bootWorker()` (private) — runs `bootProcess()` and then `registerWorkers()`.

## Relationships
- `./process-boot`: `bootProcess` does the shared boot (the same one the web process calls). `createStop` builds `stop` from the active server, the enabled modules and a callback that clears the server reference.
- `./workers`: `registerWorkers` binds the consumers, as the last boot step.
- `./config`: `APP_CONFIG_SLICES` is passed to `registerModules`.
- `../modules`: `enabledModules` supplies modules to register and their `workerMounts`.
- `@kernel/registry`: `registerModules`.
- `@infrastructure/runtime/config`: `serverConfig().NODE_WORKER_PORT` is the listener's port.
- `@infrastructure/runtime/server-lifecycle`: `listenOn` binds the app.
- `@infrastructure/http/response`: `rejectResponse` produces the 404.
- `@infrastructure/adapters/logger`: logs the "Worker listening on port …" message.
- `tests/unit/app/worker-process.test.ts` covers this file. `tests/unit/scripts/ops/reencrypt.test.ts` is also a graph neighbor, but the file itself shows no direct interaction with it.

## Notes
- Boot order matters: consumers bind last, after i18n and the other boot steps, so a job never renders a translation key instead of a sentence.
- The listener binds on all interfaces (unlike a sidecar's loopback) so the scraper can reach it over the network. The only routes are the liveness probe and the token-guarded scrape.
- `/livez` reports only that the process answers, never the state of a dependency.
- The worker app has no session, rate limit or locale handling.
- `boot` is exposed without the listener, so a caller can bind consumers alone.
- `stop` resets the stored server reference through the callback passed to `createStop`.
