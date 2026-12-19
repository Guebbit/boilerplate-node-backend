---
source: tests/unit/app/worker.test.ts
source_sha256: 976b4d50f7e3b7f37a722d9de99362a37515b4a5b50ba32ac3de178fe5daceae
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-19T06:33:46.515202+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/worker.test.ts

## Purpose
Unit test for `src/worker.ts`, the worker process entry. It verifies the startup order (environment, then tracing, then the worker) and how the entry handles the worker it builds. The worker is loaded after `startTracing()` because the worker pulls in the models and the handlers' dependencies, which OTel must patch. The same reasoning applies to `main.test.ts`.

## Key elements
- `loaded`: an array that records which collaborators were touched, in order. The mock factories and `startTracing` push to it.
- `stop` and `start`: `jest.fn` stand-ins for the built worker's teardown and start. Both resolve by default.
- `registerSignalHandlers` and `failBoot`: mocks of the lifecycle's signal wiring and boot-failure exit. They record calls and do not install handlers or exit.
- `jest.mock(...)` calls replacing these modules:
  - `@infrastructure/runtime/otel-sdk` (pushes `'tracing'` from `startTracing`)
  - `@infrastructure/runtime/mongoose-boot`
  - `src/infrastructure/config/dotenv`
  - `src/app/development-doubles` (`loadDevelopmentDoubles`)
  - `@app/worker-process` (`createWorker` returns `{ start, stop }`)
  - `@infrastructure/runtime/server-lifecycle`
- `settle()`: waits one `setImmediate` tick so the entry's dynamic imports can finish.
- Test cases:
  - **Success path:** `loaded` must equal `dotenv`, `mongoose-boot`, `tracing`, `development-doubles`, `worker-process`, in that order. `registerSignalHandlers` is called with `stop`, `start` is called once, and `failBoot` is not called.
  - **Failure path:** when `start` rejects, `failBoot` is called with the error and `stop`.

## Relationships
It imports `src/worker` and mocks that module's collaborators. No graph neighbors are listed.

## Notes
- The entry runs on import. `beforeEach` calls `jest.resetModules()`, clears `loaded`, and clears the `registerSignalHandlers`, `start` and `failBoot` mocks (not `stop`), so every case gets a fresh module load.
- The factories for `mongoose-boot`, `dotenv` and `worker-process` push to `loaded` when they run. Their position in the order therefore shows when the entry first imports them.
- The failure test uses `start.mockRejectedValueOnce`.
