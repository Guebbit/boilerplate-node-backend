---
source: tests/unit/app/worker.test.ts
source_sha256: 976b4d50f7e3b7f37a722d9de99362a37515b4a5b50ba32ac3de178fe5daceae
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-19T04:45:38.149004+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/worker.test.ts

## Purpose
Unit test for `src/worker.ts`, the worker process entry point. It verifies the startup order (environment, then tracing, then the worker) and what the entry does with the worker it builds. The order matters because the worker pulls in the models and the handlers' own dependencies, and OpenTelemetry has to patch those after `startTracing()` runs. This is the same reason `main.test.ts` exists.

## Key elements
- `loaded`: an array that records the order in which the mocked collaborators are touched.
- `stop` / `start`: jest mocks for the built worker's teardown and start methods.
- `registerSignalHandlers` / `failBoot`: jest mocks that record the lifecycle's signal wiring and boot-failure exit instead of running them.
- `jest.mock(...)` calls: replace these modules with recorders.
  - `@infrastructure/runtime/otel-sdk` (`startTracing`)
  - `@infrastructure/runtime/mongoose-boot`
  - `src/infrastructure/config/dotenv`
  - `src/app/development-doubles` (`loadDevelopmentDoubles`)
  - `@app/worker-process` (`createWorker` returns `{ start, stop }`)
  - `@infrastructure/runtime/server-lifecycle`
- `settle()`: waits one `setImmediate` tick so the entry's dynamic imports can finish.
- Test cases:
  - Happy path: the load order is `dotenv`, `mongoose-boot`, `tracing`, `development-doubles`, `worker-process`. `registerSignalHandlers` is called with `stop`, `start` is called once, and `failBoot` is not called.
  - Failure path: when `start` rejects, `failBoot` is called with the error and `stop`.

## Relationships
No graph neighbors are listed. The file imports `src/worker` and mocks its collaborators (listed above) by module path.

## Notes
- The entry runs on import, so `beforeEach` calls `jest.resetModules()` and clears `loaded` and the mock call counts. Each case therefore gets a fresh module registry.
- Some mocks push to `loaded` inside the factory, so they record when the module is first required. `startTracing` and `loadDevelopmentDoubles` record when they are called.
- The happy-path test does not assert on what `start` resolves to.
