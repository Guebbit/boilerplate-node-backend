---
source: src/worker.ts
source_sha256: d3599dfcc3c5a4e489be216208e4e26eae8612d22ce2eeac0f97dc30bb52a5f2
context_sha256: bfe22ec979ae7d350cd588c2fb109dd61fbb732ed78db5c3e06a17924907c849
generated_at: 2026-12-24T23:35:30.446015+00:00
model: claude-code:claude-sonnet-5-5
---

# src/worker.ts

## Purpose
Entry point for the worker process. It is what `npm run dev:worker`, the `worker` compose service and the `worker` Deployment run. It uses the same image as `main.ts` with a different command. It boots tracing and the development doubles, builds the worker, registers signal handlers and starts consuming jobs.

## Key elements
- **Side-effect imports**:
  - `./infrastructure/config/dotenv` loads `.env` into the environment and must come first.
  - `@infrastructure/runtime/mongoose-boot` sets Mongoose defaults, which are read at schema build, so it must come before any model loads.
- **`startTracing()`** (from `otel-sdk`) starts the OpenTelemetry SDK before the models and http load, because OTel patches them as they are required.
- **Boot chain** (a promise chain, with no exports):
  1. `loadDevelopmentDoubles()` registers the doubles. It is a no-op outside `NODE_ENV=development`.
  2. It then dynamically imports `@app/worker-process` and `@infrastructure/runtime/server-lifecycle`.
  3. `createWorker()` returns `{ start, stop }`.
  4. `registerSignalHandlers(stop)` stops consuming on SIGTERM/SIGINT and then runs `stop`. It is a no-op under jest.
  5. `start()` begins consuming. If it rejects, `failBoot(error, stop)` tears down what came up.
- **Final `.catch`** logs "Could not load the worker." through `logger.error`, using `extractErrorMessage` from `@guebbit/js-toolkit`. It sets `process.exitCode = 1`.

## Relationships
- `k8s/base/worker.yaml` and `k8s/base/worker-heavy.yaml` are the Kubernetes manifests that run this entry. The file's docs name a `worker` Deployment, and these are its neighbors in the graph.
- `src/infrastructure/config/dotenv.ts` and `src/infrastructure/runtime/mongoose-boot.ts` are imported for their side effects and only read the environment.
- `src/infrastructure/runtime/otel-sdk.ts` provides `startTracing`.
- `src/app/development-doubles.ts` provides `loadDevelopmentDoubles`.
- `src/infrastructure/adapters/logger.ts` provides `logger`, which reports a failure to load the worker.
- `@app/worker-process` and `@infrastructure/runtime/server-lifecycle` are loaded dynamically. They are not in the neighbor list.

## Notes
- **Import order matters.** The worker and lifecycle modules are imported dynamically because a static import would be hoisted above `startTracing()`. The lifecycle file imports the database and the stores, which tracing patches.
- **Scaling.** To scale, run more copies of this entry. Do not fork inside it. See `docs/understand/scaling.md#how-to-run-more-than-one`.
- **Failure handling.** A boot failure exits non-zero, so a restart policy sees it. Two paths cover it: `failBoot` handles a `start()` failure, and the final `.catch` sets the exit code when loading fails.
