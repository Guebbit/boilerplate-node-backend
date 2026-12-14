---
source: scenarios/run-live.ts
source_sha256: cdbd3710e3469716340ac4c683ea02810271c119c4f20b3f9562e74f2f2813b9
context_sha256: 325abbbccfa5a175d00960dc015baf8cd524de6d8d72e28b6cc5a43422fdf2a9
generated_at: 2026-12-14T07:03:52.394051+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/run-live.ts

## Purpose
The entry point for the live e2e run (`npm run e2e:live`). It boots the real application against real Mongo, Redis and RabbitMQ, and adds the demo's reset control surface. It mirrors the boot order of `src/main.ts`, but builds the default scenario (`furnished`, else `blank`) before listening and mounts `POST /__test/restore` and the other control routes. A reset is then one request that replays rows from memory, not a process restart.

## Key elements
- **`startTracing()`**: called at module top level, before the app is imported, so OTel can patch express, http and the models.
- **Boot chain**: a `Promise` chain that runs these steps in order:
  1. `assertLiveEntryAllowed()`.
  2. `installEnvironment(LIVE_RATE_LIMITS)`.
  3. `loadDevelopmentDoubles()`.
  4. Dynamic imports of the app, modules, registry, server lifecycle, `./support/demo` and `./support/live-broker`.
  5. `createApp`, with an `extension` that has two hooks:
     - `install` calls `demo.installDemo(app, resolveJobs(enabledModules), broker.createBrokerGate())`.
     - `afterBoot` calls `demo.restoreScenario()`.
- **Shutdown and failure handling**:
  - `lifecycle.registerSignalHandlers(stop)` wires SIGTERM and SIGINT to the app's graceful `stop`.
  - A failed `start()` goes to `lifecycle.failBoot(error, stop)`, which tears down what already came up.
  - Any other boot failure is logged as `live entry failed to boot` and exits with code 1.

## Relationships
- `scenarios/rate-limits.ts`: supplies `LIVE_RATE_LIMITS`, which is installed into the environment before the app loads.
- `scenarios/support/live-guards.ts`: supplies `assertLiveEntryAllowed`, which refuses a deployment, a run without `NODE_E2E_RUN`, and any non-loopback host.
- `src/app/development-doubles.ts`: `loadDevelopmentDoubles()` runs before the app is imported.
- `src/infrastructure/config/dotenv.ts`: imported first for its side effect of loading `.env`.
- `src/infrastructure/config/store.ts`: `installEnvironment` applies the rate-limit overrides.
- `src/infrastructure/runtime/mongoose-boot.ts`: imported for its side effect, before any model loads, because Mongoose defaults are read at schema build.
- `src/infrastructure/runtime/otel-sdk.ts`: supplies `startTracing`.
- `src/infrastructure/adapters/logger.ts`: supplies `logger`, used to report boot failure.
- Also uses `../src/app`, `../src/modules`, `@kernel/registry`, `@infrastructure/runtime/server-lifecycle`, `./support/demo` and `./support/live-broker`. These are not in the neighbor list.

## Notes
- **Import order matters.** The dotenv, mongoose-boot and OTel imports must come first. `installEnvironment` must run before the app is imported, because a rate limiter reads its budget once at import.
- **Differences from `run-server.ts`**, which uses the same `createApp` extension:
  - It uses no in-memory Mongo.
  - It does not force Redis or the broker to be absent.
  - It does not force the outbox mail transport, so mail goes through SMTP to Mailpit.
  - It raises the rate limits only for the budgets no live spec reads (`LIVE_SPEC_BUDGETS`).
- **A worker is required.** It needs a worker running beside it (`npm run e2e:worker`).
- **Its routes have no login.** This is why the guards restrict it to loopback.
