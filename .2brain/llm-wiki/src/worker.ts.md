---
source: src/worker.ts
source_sha256: d3599dfcc3c5a4e489be216208e4e26eae8612d22ce2eeac0f97dc30bb52a5f2
context_sha256: 9715015c743338bc66498ee3f3f99b6c2cb7ab20217930c03fb5b78516f41cd0
generated_at: 2026-12-14T08:22:09.832759+00:00
model: claude-code:claude-sonnet-5-5
---

# src/worker.ts

## Purpose
Entry point for the worker process, run by `npm run dev:worker`, the `worker` compose service and the `worker` Deployment. It uses the same image as `main.ts` with a different command. It boots the environment, tracing and development doubles in a fixed order, then builds the worker, registers signal handlers and starts consuming jobs.

## Key elements
- **Side-effect imports**: `./infrastructure/config/dotenv` loads `.env` and must come first. `@infrastructure/runtime/mongoose-boot` sets Mongoose defaults before any model loads.
- **`startTracing()`**: called synchronously at module level, before the worker, models and http load, so OpenTelemetry can patch them as they are required.
- **`loadDevelopmentDoubles()`**: registers the development doubles. It is a no-op outside `NODE_ENV=development`.
- **Dynamic imports**: `@app/worker-process` (`createWorker`) and `@infrastructure/runtime/server-lifecycle` (`failBoot`, `registerSignalHandlers`) are loaded with `import()` after the doubles register.
- **Boot sequence**:
  1. `createWorker()` returns `{ start, stop }`.
  2. `registerSignalHandlers(stop)` is called.
  3. `start()` runs. If it rejects, `failBoot(error, stop)` is called.
- **Outer `.catch`**: logs "Could not load the worker." through `logger.error`, using `extractErrorMessage` from `@guebbit/js-toolkit`, and sets `process.exitCode = 1`.

## Relationships
- `src/infrastructure/config/dotenv.ts`: imported for its side effect of loading `.env` into the environment. It must be the first import.
- `src/infrastructure/runtime/mongoose-boot.ts`: imported for its side effect of setting Mongoose defaults before schemas are built.
- `src/infrastructure/runtime/otel-sdk.ts`: provides `startTracing()`.
- `src/infrastructure/adapters/logger.ts`: provides `logger`, used only to report a failure to load the worker.
- `src/app/development-doubles.ts`: provides `loadDevelopmentDoubles()`, awaited before the worker modules are imported.
- Not graph neighbors, but loaded dynamically: `@app/worker-process` and `@infrastructure/runtime/server-lifecycle`.

## Notes
- The worker and lifecycle modules are imported dynamically on purpose. A static import would be hoisted above `startTracing()`, and tracing could no longer patch the database and stores.
- Do not reorder the top imports or the `startTracing()` call.
- Boot failures have two paths. A failure inside `start()` goes through `failBoot`, which tears down what already came up and exits non-zero so a restart policy sees it. A failure while loading modules or the doubles is logged and sets `process.exitCode = 1`.
- To scale, run more copies of this entry. Do not fork inside it (see `docs/understand/scaling.md#how-to-run-more-than-one`).
- According to the source comment, `registerSignalHandlers` stops consuming first on SIGTERM/SIGINT and then runs `stop`. It is a no-op under jest.
