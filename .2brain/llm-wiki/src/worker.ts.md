---
source: src/worker.ts
source_sha256: d3599dfcc3c5a4e489be216208e4e26eae8612d22ce2eeac0f97dc30bb52a5f2
context_sha256: 9715015c743338bc66498ee3f3f99b6c2cb7ab20217930c03fb5b78516f41cd0
generated_at: 2026-12-14T12:47:34.018216+00:00
model: claude-code:claude-sonnet-5-5
---

# src/worker.ts

## Purpose
The worker process entry point. It's what `npm run dev:worker`, the `worker` compose service and the `worker` Deployment run. It uses the same image as `main.ts` with a different command. It boots tracing, registers development doubles, then builds and starts the worker. To scale, run more copies of this entry. Don't fork inside it.

## Key elements
- **Side-effect imports (first):** `./infrastructure/config/dotenv` loads `.env` into the environment. `@infrastructure/runtime/mongoose-boot` sets Mongoose defaults before any model loads.
- **`startTracing()`:** starts the OpenTelemetry SDK before the models, http and handler dependencies load, so OTel can patch them as they're required.
- **Boot chain:** `loadDevelopmentDoubles()`, then a dynamic import of `@app/worker-process` and `@infrastructure/runtime/server-lifecycle`.
  - `createWorker()` returns `{ start, stop }`.
  - `registerSignalHandlers(stop)` handles SIGTERM/SIGINT. It stops consuming first, then runs `stop`. It's a no-op under jest.
  - `start()` runs next. If it rejects, `failBoot(error, stop)` tears down what already came up.
- **Outer `.catch`:** logs `Could not load the worker.` with `extractErrorMessage` and sets `process.exitCode = 1`.

## Relationships
- `src/infrastructure/config/dotenv.ts`: imported first for its side effect of loading `.env`.
- `src/infrastructure/runtime/mongoose-boot.ts`: imported for its side effect, so Mongoose defaults apply before schemas are built.
- `src/infrastructure/runtime/otel-sdk.ts`: provides `startTracing`.
- `src/app/development-doubles.ts`: provides `loadDevelopmentDoubles`, which registers doubles before any job runs.
- `src/infrastructure/adapters/logger.ts`: provides `logger`, used to report a failure to load the worker.

## Notes
- **Dynamic imports:** `worker-process` and `server-lifecycle` are imported dynamically on purpose. A static import would be hoisted above `startTracing()`, and the lifecycle file imports the database and stores that tracing patches.
- **Import order:** the order matters: dotenv, then mongoose-boot, then OTel, then the development doubles, then the worker.
- **Development doubles:** `loadDevelopmentDoubles` is a no-op outside `NODE_ENV=development`.
- **Failure exit codes:** both failure paths aim for a non-zero exit so a restart policy notices. The outer catch sets `process.exitCode = 1`. `failBoot`'s own exit behavior isn't visible in this file.
- **Further reading:** see `docs/understand/scaling.md#how-to-run-more-than-one`.
