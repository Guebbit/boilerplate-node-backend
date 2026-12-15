---
source: scenarios/run-live.ts
source_sha256: cdbd3710e3469716340ac4c683ea02810271c119c4f20b3f9562e74f2f2813b9
context_sha256: 325abbbccfa5a175d00960dc015baf8cd524de6d8d72e28b6cc5a43422fdf2a9
generated_at: 2026-12-14T09:52:15.769837+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/run-live.ts

## Purpose
The live e2e entry point (`npm run e2e:live`). It boots the real application against real Mongo, Redis and RabbitMQ and adds the demo's reset surface. A reset is a single request that replays rows from memory. It does not need a process that boots the app and seeds the scenario again.

## Key elements
- **Top-level boot chain**: a `Promise` chain run as a script (`#!/usr/bin/env tsx`). The chain runs these steps in order:
  1. `assertLiveEntryAllowed()`.
  2. `installEnvironment(LIVE_RATE_LIMITS)`.
  3. `loadDevelopmentDoubles()`.
  4. Dynamic imports of the app, modules, registry, server lifecycle, `./support/demo` and `./support/live-broker`.
  5. `createApp(...)` followed by `start()`.
- **`startTracing()`**: called synchronously, before any app code loads, so OTel can patch express, http and the models.
- **`createApp({ extension })`**:
  - `install` calls `demo.installDemo(app, resolveJobs(enabledModules), broker.createBrokerGate())`.
  - `afterBoot` calls `demo.restoreScenario()`.
  - The extension is the same one `run-server.ts` passes.
  - Per the file header, it builds the default scenario (`furnished`, else `blank`) before listening and mounts `POST /__test/restore` and the rest of the control surface.
- **Signal handling**: `lifecycle.registerSignalHandlers(stop)` runs the graceful `stop` on SIGTERM and SIGINT.
- **Failure handling**:
  - A `start()` failure goes to `lifecycle.failBoot(error, stop)`, which tears down what already came up.
  - Any other boot error is logged as `live entry failed to boot`, then the process exits with code 1.

## Relationships
- `@infrastructure/config/dotenv` is imported first so `.env` is loaded.
- `@infrastructure/runtime/mongoose-boot` is imported before any model loads, because Mongoose defaults are read at schema build.
- `@infrastructure/runtime/otel-sdk` provides `startTracing`.
- `@infrastructure/adapters/logger` provides `logger`, used for the boot-failure log.
- `@infrastructure/config/store` provides `installEnvironment`, which applies `LIVE_RATE_LIMITS`.
- `./rate-limits` provides `LIVE_RATE_LIMITS`.
- `./support/live-guards` provides `assertLiveEntryAllowed`, which gates startup.
- `@app/development-doubles` provides `loadDevelopmentDoubles`.
- `../src/app`, `../src/modules`, `@kernel/registry`, `@infrastructure/runtime/server-lifecycle`, `./support/demo` and `./support/live-broker` are loaded lazily with `import()` after the environment is prepared.

## Notes
- **Differences from `run-server.ts`**:
  - It uses no in-memory Mongo.
  - It does not force Redis or the broker to be absent. It uses whatever the environment names, so a worker must run beside it (`npm run e2e:worker`).
  - It does not force the outbox mail transport, so mail goes through SMTP to Mailpit.
  - Rate limits are raised only for the budgets no live spec reads (`LIVE_SPEC_BUDGETS`).
- **Safety**: it refuses a deployment, a run without `NODE_E2E_RUN`, and any non-loopback host, because its routes have no login. See `./support/live-guards`.
- **Ordering matters**:
  - `installEnvironment` must run before the app is imported, because a limiter reads its budget once, at import.
  - The app is therefore imported dynamically, after the guards and doubles.
