---
source: src/app/worker-process.ts
source_sha256: a888cf5ea0ea9b47db8348d8e68265cce6211e565732e63e7f84b77f9c3906f9
context_sha256: 5754988faeb55d1278251e6a82503a609a3a095bf3919cc051e3c2dd9bfbf822
generated_at: 2026-12-29T05:13:42.359979+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/worker-process.ts

## Purpose
Entry point for the worker process, one copy per `worker` service. It consumes jobs from the broker (sending email, digesting images, delivering webhooks). The web process only publishes. It boots the same stores, queue, translations and mail templates as the web process, then binds consumers last. It also runs a small HTTP listener for the container health check and the Prometheus scrape.

## Key elements
- `WorkerInstance`: the interface returned by `createWorker`.
  - `boot()` connects and binds every consumer without opening the listener.
  - `start()` runs `boot`, then the listener, and resolves with the `Server` once it is bound.
  - `stop()` shuts down gracefully: stops consuming, lets running jobs settle, and closes the stores.
- `createWorker()`: synchronous factory, with the same split as `createApp`. It calls `registerModules(enabledModules, APP_CONFIG_SLICES)` and `installProcessErrorHandlers()` immediately. Connecting and consuming wait for `boot`/`start`.
- `createWorkerApp()` (private): builds the Express app with these parts, in order:
  - `secureHeaders`.
  - A `Cache-Control: no-store` header on every response.
  - `GET /livez`, which returns plain-text `ok`.
  - Each module's `workerMounts` (`basePath` and `routes`), such as the Prometheus scrape.
  - A problem-details 404 for everything else, via `rejectResponse(response, 404)`.
- `bootWorker()` (private): `bootProcess()` followed by `registerWorkers()`. Consumers bind last so a job renders with its translations instead of a raw key.

## Relationships
- `./process-boot`: supplies `bootProcess` (shared with the web process) and `createStop`, which builds `stop` from the active server, `enabledModules`, and a reset callback.
- `./workers`: `registerWorkers` binds the queue consumers.
- `@kernel/registry` and `../modules`: `registerModules` and `enabledModules` register the modules. Their `workerMounts` are mounted on the worker app.
- `./config`: `APP_CONFIG_SLICES` is passed to module registration.
- `./error-handling`: `installProcessErrorHandlers`.
- `./secure-headers` and `./security`: `secureHeaders` middleware, and `applyServerTimeouts` on the bound server.
- `@infrastructure/runtime/config`: `serverConfig().NODE_WORKER_PORT` gives the port.
- `@infrastructure/runtime/server-lifecycle`: `listenOn` opens the listener.
- `@infrastructure/http/response`: `rejectResponse` for the 404.
- `@infrastructure/adapters/logger`: logs the "Worker listening" message.
- Tests: `tests/unit/app/worker-process.test.ts` covers this file. `tests/unit/scripts/ops/reencrypt.test.ts` is also linked in the graph.

## Notes
- The worker does not serve the API's routes, run the scheduler (`cron` does that), or hold the rate-limit store. The app has no session, rate limit or locale handling.
- The listener binds on every interface, unlike a sidecar's loopback, because the scraper reaches it over the network. The only routes are the liveness probe and the token-guarded scrape.
- `/livez` reports that the process answers, never the state of a dependency.
- Module registration happens in `createWorker`, which is synchronous. Connections and consumers are only set up in `boot`/`start`.
