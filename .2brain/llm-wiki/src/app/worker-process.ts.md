---
source: src/app/worker-process.ts
source_sha256: a888cf5ea0ea9b47db8348d8e68265cce6211e565732e63e7f84b77f9c3906f9
context_sha256: 5754988faeb55d1278251e6a82503a609a3a095bf3919cc051e3c2dd9bfbf822
generated_at: 2026-12-29T06:00:49.055715+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/worker-process.ts

## Purpose
Entry point for the worker process, one copy per `worker` service. It consumes jobs from the broker (sending email, digesting images, delivering webhooks). The web process only publishes jobs. The worker also runs a small HTTP listener for `GET /livez` (container health check) and the Prometheus scrape, on `NODE_WORKER_PORT`. It does not serve the API's routes, run the scheduler (`cron` does) or hold the rate-limit store.

## Key elements
- `WorkerInstance` is the interface `createWorker` returns:
  - `boot()` connects and binds every consumer without opening the listener.
  - `start()` runs `boot`, then opens the listener, and resolves once it is bound.
  - `stop()` shuts down gracefully: it stops consuming, lets running jobs settle and closes the stores.
- `createWorker()` is the only export. It is synchronous, like `createApp`. It calls `registerModules(enabledModules, APP_CONFIG_SLICES)` and `installProcessErrorHandlers()`, then returns `{ boot, start, stop }`. Connecting and consuming wait for `boot`.
- `bootWorker` (internal) runs `bootProcess()` and then `registerWorkers()`. Consumers bind last so a job renders with i18n and mail templates already loaded, not a bare key.
- `createWorkerApp` (internal) builds the Express app:
  - It applies `secureHeaders`.
  - It sets `Cache-Control: no-store` on every response.
  - `GET /livez` returns `ok` as `text/plain`.
  - It mounts each enabled module's `workerMounts` (`basePath`, `routes`), which carry the Prometheus scrape.
  - A fallthrough returns the API's problem-details 404 through `rejectResponse`.
- `stop` is built with `createStop(() => activeServer, enabledModules, reset)`. The reset callback clears `activeServer`.

## Relationships
- `./process-boot`: `bootProcess` is the same boot the web process uses. `createStop` supplies the shutdown logic.
- `./workers`: `registerWorkers` binds the queue consumers after boot.
- `./config`: `APP_CONFIG_SLICES` is passed to `registerModules`.
- `@kernel/registry`: `registerModules` registers the modules, including event subscriptions and the config gate.
- `../modules`: `enabledModules` supplies the `workerMounts` and the modules passed to `createStop`.
- `./error-handling`: `installProcessErrorHandlers` is called at creation.
- `./secure-headers` and `./security`: `secureHeaders` is the listener's middleware. `applyServerTimeouts` is applied to the server after it is bound.
- `@infrastructure/runtime/config`: `serverConfig().NODE_WORKER_PORT` gives the port.
- `@infrastructure/runtime/server-lifecycle`: `listenOn` opens the listener.
- `@infrastructure/http/response`: `rejectResponse` produces the 404.
- `@infrastructure/adapters/logger`: the `logger` reports the listening port.
- Tests: `tests/unit/app/worker-process.test.ts` covers this file. `tests/unit/scripts/ops/reencrypt.test.ts` is a graph neighbor.

## Notes
- The listener binds on every interface, unlike a sidecar's loopback, because the scraper reaches the worker over the network. The only routes are the liveness probe and the token-guarded scrape.
- `/livez` reports that the process answers. It never checks dependencies.
- The worker app has no session, rate limit or locale handling.
- `boot` and `start` both call `bootWorker`, so use one or the other, not both. The file doesn't guard against running it twice.
