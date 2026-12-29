---
source: src/worker.ts
source_sha256: cfbc9673f6a6e41e652b949b45b2f2d28460202b34f10f6fdcec10134c01cffe
context_sha256: 9715015c743338bc66498ee3f3f99b6c2cb7ab20217930c03fb5b78516f41cd0
generated_at: 2026-12-29T05:27:58.966278+00:00
model: claude-code:claude-sonnet-5-5
---

# src/worker.ts

## Purpose
Entry point of the worker process. It's what `npm run dev:worker`, the `worker` compose service and the `worker` Deployment run. It uses the same image as `main.ts` with a different command. It bootstraps the environment, tracing and development doubles in a fixed order, then builds the worker, registers signal handlers and starts consuming.

## Key elements
- **Side-effect imports** (`./infrastructure/config/dotenv`, `@infrastructure/runtime/mongoose-boot`): load `.env` and set Mongoose defaults. Both must run before anything else reads the environment or builds a schema.
- **`startTracing()`**: starts the OpenTelemetry SDK before the models, http and handlers load, so tracing can patch them as they're required.
- **`loadDevelopmentDoubles()`**: registers development doubles. It's a no-op outside `NODE_ENV=development`.
- **Dynamic imports**: `@app/worker-process` (`createWorker`) and `@infrastructure/runtime/server-lifecycle` (`failBoot`, `registerSignalHandlers`).
- **Boot chain**:
  1. `createWorker()` returns `{ start, stop }`.
  2. `registerSignalHandlers(stop)` handles SIGTERM/SIGINT. It stops consuming first, then runs `stop`, and is a no-op under jest.
  3. `start()` runs, and any failure goes to `failBoot(error, stop)`.
- **Outer `.catch`**: logs "Could not load the worker." through `logger.error` and sets `process.exitCode = 1`.

## Relationships
- `src/infrastructure/config/dotenv.ts`: imported first, for its side effect of loading `.env`.
- `src/infrastructure/runtime/mongoose-boot.ts`: imported second, for its side effect of setting Mongoose defaults before any model loads.
- `src/infrastructure/runtime/otel-sdk.ts`: provides `startTracing`, called right after the static imports.
- `src/app/development-doubles.ts`: provides `loadDevelopmentDoubles`, awaited before the worker is loaded.
- `src/infrastructure/adapters/logger.ts`: provides `logger`, used to report a failure to load the worker.

## Notes
- The worker and lifecycle modules are imported dynamically on purpose. A static import would be hoisted above `startTracing()`, and the lifecycle file imports the database and stores that tracing needs to patch.
- A boot failure in `start()` tears down what already came up and exits non-zero, so a restart policy sees it. A failure while loading the modules only sets `process.exitCode = 1`.
- To scale, run more copies of this entry rather than forking inside it. See `docs/understand/scaling.md#how-to-run-more-than-one`.
