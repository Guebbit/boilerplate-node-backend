---
source: tests/unit/app/worker-process.test.ts
source_sha256: 53d79f1dc91dc2df57bf7a0558f03327e15638bec41dbab733763f21984b0867
context_sha256: 36f121d03e3acdbce3765432d512f5c87b684d45e5f15af5a702505ef69fdd17
generated_at: 2026-12-14T13:36:11.437587+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/worker-process.test.ts

## Purpose
Unit tests for `createWorker` from `@app/worker-process`. They check what the worker boots, the order it boots in, how its HTTP listener answers on its own port, and what it hands to shutdown. The central rule is that consumers bind last, after the shared boot (stores, translations, mail templates). Otherwise an early job could send a translation key instead of a sentence.

## Key elements
- **`calls`**: an array that records the boot steps in order (`'boot-process'`, then `'consumers'`).
- **Module mocks**:
  - `process-boot` (`bootProcess`, `createStop`), `workers` (`registerWorkers`), `@kernel/registry` (`registerModules`) and `app/config` (`APP_CONFIG_SLICES: ['stub-slice']`) are recorded rather than run.
  - `src/modules` is replaced with two modules. The first is a real `observability` module whose worker mount is the actual `workerRouter` from `@modules/observability/worker-routes`, at `/observability`. The second, `no-worker-routes`, has no worker mounts.
- **`urlOf(server, path)`**: builds a `127.0.0.1` URL from the started server's port.
- **`freePort()`**: asks the OS for a free port by listening on port 0, then releases it.
- **`withStartedWorker(body)`**: sets `NODE_WORKER_PORT` to a free port, calls `createWorker().start()` and runs `body(server)`. It closes the server when `body` settles.
- **Test cases**:
  - `registerModules` is called once at creation, with `['stub-slice']`.
  - `createStop` receives `enabledModules`, so module `settle` hooks run at shutdown.
  - `boot()` yields `['boot-process', 'consumers']`.
  - The listener opens only after the consumers are bound.
  - `GET /livez` returns 200, and API routes such as `/products` return 404.
  - Unknown paths get secure headers (no `x-powered-by`, `x-content-type-options: nosniff`) and a `application/problem+json` 404.
  - `/observability/metrics` returns 401 for no or wrong credentials and 200 with the right bearer token, with a body containing `# HELP`.
  - `/observability/metrics` returns 503 when no token is configured.

## Relationships
- **`src/app/worker-process.ts`** (imported as `@app/worker-process`): the unit under test. Its collaborators are mocked, except the observability router.
- **`src/modules.ts`**: mocked as `src/modules`. The test imports the mocked `enabledModules` and asserts that the same reference reaches `createStop`.
- **`tests/support/environment.ts`**: provides `setEnvironment` (imported as `@tests/environment`). It sets `NODE_WORKER_PORT` and `NODE_METRICS_TOKEN`; setting the token to `undefined` exercises the unconfigured case.

## Notes
- `beforeEach` clears `calls` and all mocks.
- The tests make real `fetch` calls to a real listener on a free port. They do not use a mocked HTTP layer.
- `jest.mock` factories read `calls`, `createStop` and `registerModules` lazily. `createStop` is wrapped in a closure, which keeps the mock factories safe from hoisting.
