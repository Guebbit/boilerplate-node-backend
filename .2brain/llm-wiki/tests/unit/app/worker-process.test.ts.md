---
source: tests/unit/app/worker-process.test.ts
source_sha256: 0ce8f66a99b275c8eb8b90008aa7bc83056ffa7f09d4ed08095d7a52822eb679
context_sha256: 36f121d03e3acdbce3765432d512f5c87b684d45e5f15af5a702505ef69fdd17
generated_at: 2026-12-14T08:54:45.264437+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/worker-process.test.ts

## Purpose
Unit tests for `createWorker` from `src/app/worker-process.ts`. They check what the worker process boots, the order of boot steps, what its own HTTP listener serves, and what it hands to shutdown. The central rule is that consumers bind last, after the shared boot. Otherwise an early job could send a translation key instead of a sentence.

## Key elements
- **`calls`**: array that mocked boot steps push to (`'boot-process'`, `'consumers'`), so tests can assert order.
- **Module mocks**:
  - `process-boot`: `bootProcess` records its call; `createStop` is forwarded to the `createStop` jest mock and returns `stopProcess`.
  - `workers`: `registerWorkers` records `'consumers'`.
  - `@kernel/registry`: `registerModules` is a jest mock.
  - `config`: `APP_CONFIG_SLICES` is `['stub-slice']`.
  - `src/modules`: `enabledModules` has two entries. `with-worker-routes` has a `workerMounts` entry at `/side` with `GET /ping` returning `{ pong: true }`. `no-worker-routes` has none.
- **`urlOf(server, path)`**: builds a `127.0.0.1` URL from the started server's port.
- **`freePort()`**: asks the OS for a free port by listening on 0, then releases it.
- **`withStartedWorker(body)`**: sets `NODE_WORKER_PORT` via `setEnvironment`, calls `createWorker().start()`, runs `body` against the returned server, then closes the server.
- **Cases**:
  - `registerModules` is called once at creation with the config slices.
  - `createStop` receives `enabledModules`, so their `settle` hooks run at shutdown.
  - `boot()` produces `['boot-process', 'consumers']`.
  - The listener opens only after consumers are bound.
  - `GET /livez` returns 200, and API routes such as `/notes` return 404.
  - An unknown path returns a problem-details 404 (`application/problem+json`) with secure headers: no `x-powered-by`, and `x-content-type-options: nosniff`.
  - Module worker mounts are served under their base path (`/side/ping` returns 200, `/ping` returns 404).

## Relationships
- **`src/app/worker-process.ts`**: the unit under test. `createWorker` is imported through the `@app/worker-process` alias.
- **`src/modules.ts`**: mocked. The test replaces `enabledModules` with the two fake modules, and one case asserts that this same array is passed to `createStop`.
- **`tests/support/environment.ts`**: provides `setEnvironment` (imported as `@tests/environment`), used to set `NODE_WORKER_PORT` for the started worker.

## Notes
- The worker is exercised with real HTTP requests (`fetch`) against a real listener on a free port. The boot, workers, registry and config collaborators are mocked.
- `beforeEach` clears `calls` and all mocks.
- `freePort` releases its port before the worker binds it, so another process could in principle take it first.
