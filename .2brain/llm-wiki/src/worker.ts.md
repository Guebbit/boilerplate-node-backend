---
source: src/worker.ts
source_sha256: cfbc9673f6a6e41e652b949b45b2f2d28460202b34f10f6fdcec10134c01cffe
context_sha256: 9715015c743338bc66498ee3f3f99b6c2cb7ab20217930c03fb5b78516f41cd0
generated_at: 2026-12-29T06:41:37.780489+00:00
model: claude-code:claude-sonnet-5-5
---

# src/worker.ts

## Purpose
Entry point for the worker process. It's what `npm run dev:worker`, the `worker` compose service and the `worker` Deployment run. It uses the same image as `main.ts` with a different command. It boots the environment, tracing and development doubles in a fixed order, then builds the worker, installs signal handlers and starts consuming.

## Key elements
- **Side-effect imports**: `./infrastructure/config/dotenv` loads `.env` into the environment. `@infrastructure/runtime/mongoose-boot` sets Mongoose defaults before any model loads.
- **`startTracing()`**: called synchronously at module load to start the OpenTelemetry SDK before the models and http load, since OTel patches them as they're required.
- **Boot chain**:
  1. `loadDevelopmentDoubles()` runs first.
  2. `@app/worker-process` and `@infrastructure/runtime/server-lifecycle` are then imported dynamically.
  3. `createWorker()` returns `{ start, stop }`.
  4. `registerSignalHandlers(stop)` is registered.
  5. `start()` runs, and a failure goes to `failBoot(error, stop)`.
- **Outer `.catch`**: logs "Could not load the worker." through `logger.error` and sets `process.exitCode = 1`.

## Relationships
- `src/infrastructure/config/dotenv.ts`: imported first, for its side effect of loading `.env`.
- `src/infrastructure/runtime/mongoose-boot.ts`: imported for its side effect, before any model loads.
- `src/infrastructure/runtime/otel-sdk.ts`: provides `startTracing()`.
- `src/infrastructure/adapters/logger.ts`: provides `logger`, used to report a load failure.
- `src/app/development-doubles.ts`: provides `loadDevelopmentDoubles()`, which registers the doubles before any job runs. It's a no-op outside `NODE_ENV=development`.
- Loaded dynamically and not in the neighbor list: `@app/worker-process` (`createWorker`) and `@infrastructure/runtime/server-lifecycle` (`failBoot`, `registerSignalHandlers`).

## Notes
- **Import order matters.** `dotenv` and `mongoose-boot` must come first, then OTel, then everything else. The worker and lifecycle modules are imported dynamically because a static import would be hoisted above `startTracing()`. The lifecycle file imports the database and the stores, which tracing patches.
- **Boot failure.** A failure in `start()` goes through `failBoot`, which tears down what already came up and exits non-zero, so a restart policy sees it. A failure while loading the worker modules only sets `process.exitCode = 1`.
- **Signals.** SIGTERM and SIGINT stop consuming first, then run `stop`. This is a no-op under jest.
- **Scaling.** Run more copies of this entry rather than forking inside it. See `docs/understand/scaling.md#how-to-run-more-than-one`.
