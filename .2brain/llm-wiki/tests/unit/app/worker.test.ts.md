---
source: tests/unit/app/worker.test.ts
generated_at: 2026-12-14T13:36:27.150328+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/worker.test.ts

## Purpose
Unit test for `src/worker.ts`, the worker process entry. It checks the entry's load order (environment, then tracing, then the worker) and what the entry does with the worker it builds. The order matters because the worker pulls in models and handler dependencies that OpenTelemetry must patch, so they have to load after `startTracing()`. The reasoning is the same as for `main.test.ts`.

## Key elements
- `loaded`: an array that each mocked collaborator pushes to when it is touched. It records the load order.
- `stop`, `start`: jest mocks for the built worker's teardown and start. Both resolve by default.
- `registerSignalHandlers`, `failBoot`: jest mocks of the lifecycle's signal wiring and boot-failure exit. They are recorded and never run for real.
- `jest.mock(...)` calls replace these modules:
  - `@infrastructure/runtime/otel-sdk`: `startTracing` pushes `'tracing'`.
  - `@infrastructure/runtime/mongoose-boot`: pushes `'mongoose-boot'` when loaded.
  - `src/infrastructure/config/dotenv`: pushes `'dotenv'` when loaded.
  - `src/app/development-doubles`: `loadDevelopmentDoubles` pushes `'development-doubles'`.
  - `@app/worker-process`: pushes `'worker-process'` when loaded. `createWorker` returns `{ start, stop }`.
  - `@infrastructure/runtime/server-lifecycle`: exports `registerSignalHandlers` and `failBoot`.
- `settle()`: waits one `setImmediate` tick so the entry's dynamic imports finish.
- Test 1, the happy path:
  - `loaded` must equal `dotenv`, `mongoose-boot`, `tracing`, `development-doubles`, `worker-process`, in that order.
  - `registerSignalHandlers` is called with `stop`.
  - `start` is called once.
  - `failBoot` is not called.
- Test 2, the failure path:
  - `start` rejects once with `broker auth refused`.
  - `failBoot` must be called with that error and `stop`.

## Relationships
The graph lists no neighbors for this file. It imports and runs `src/worker.ts`, the module under test, and replaces every collaborator with a mock, so none of the real modules are loaded.

## Notes
- The entry runs on import. The second test calls `jest.resetModules()` before importing again, so the entry executes a second time.
- `loaded` is never cleared between tests. The order assertion works only because it is made in the first test.
- `mongoose-boot`, `dotenv` and `worker-process` record their load through the mock factory, so the entry's `import` or `require` timing is what is measured. `tracing` is recorded when `startTracing()` is called.
