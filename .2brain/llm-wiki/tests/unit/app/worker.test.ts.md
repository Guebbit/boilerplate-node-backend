---
source: tests/unit/app/worker.test.ts
source_sha256: 2dba84ef6558384aa7482fcb7176158c1ee3ad586328217a6fdffcf45ce4fd80
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T08:54:51.093290+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/worker.test.ts

## Purpose
Unit test for `src/worker.ts`, the worker process entry point. It verifies the entry's boot ordering (environment, then tracing, then the worker) and how it handles a failed worker start. The ordering matters because the worker pulls in models and handler dependencies that OpenTelemetry must patch, so it has to load after `startTracing()`. Same rationale as `main.test.ts`.

## Key elements
- `loaded`: array that records, in order, which collaborators the entry touched. Mock factories and `startTracing` push to it.
- `stop` / `start`: jest mocks for the built worker's teardown and start. `start` resolves by default and can be made to reject.
- `registerSignalHandlers` / `failBoot`: mocks of the lifecycle's signal wiring and boot-failure exit. They record calls rather than installing handlers or exiting.
- `jest.mock(...)` calls: replace `otel-sdk`, `mongoose-boot`, `config/dotenv`, `development-doubles`, `worker-process` and `server-lifecycle`. The side-effect-only modules push their name to `loaded` when their factory runs. `createWorker` returns `{ start, stop }`.
- `settle()`: waits one `setImmediate` tick so the entry's dynamic imports finish.
- Test 1, happy path: asserts `loaded` equals `['dotenv', 'mongoose-boot', 'tracing', 'development-doubles', 'worker-process']`. It also asserts that `registerSignalHandlers` was called with `stop`, that `start` was called once, and that `failBoot` was not called.
- Test 2, failure path: makes `start` reject once with `Error('broker auth refused')`. It asserts `failBoot` is called with that error and `stop`.

## Relationships
No graph neighbors. It imports `src/worker` directly and mocks its collaborators by module path (both `@infrastructure/...` / `@app/...` aliases and relative paths).

## Notes
- The entry runs on import, so the second test calls `jest.resetModules()` before re-importing to run it again.
- `loaded` and the mocks are not reset between tests. Test 1 must run first for its `loaded` assertion to hold.
