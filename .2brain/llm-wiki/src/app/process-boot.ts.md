---
source: src/app/process-boot.ts
source_sha256: 1fb05994340f073eff72f1aca5abba684daa07f0ba0c2f8c5463167a8807accf
context_sha256: c51dc7a0f8d8902fa25a0af523ab0df2934a68d01264d5d7e7f72eb237a16091
generated_at: 2026-12-14T10:27:05.640572+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/process-boot.ts

## Purpose
Holds the startup and shutdown sequences that the web process and the worker process share, so the two can't drift apart: a step added for one is automatically a step for the other. It connects the stores and queue, sets up rendering and validation messages, and provides the graceful stop. It does not bind queue consumers (the worker's own last step) or open a listener (each process does that itself).

## Key elements
- **`bootProcess(serverSelectionTimeoutMs?)`** — returns a `Promise<void>` that runs these steps in order:
  1. Start the database. The optional timeout is passed through as the server-selection timeout; undefined keeps the driver default.
  2. Start the cache.
  3. Start the queue (publishing only).
  4. Call `registerImageWriteback()`, for both roles, with or without a broker.
  5. Call `setJobStaleThresholds([...appJobs, ...resolveJobs(enabledModules)])`.
  6. Run `bootRendering()`.
  7. Call `startLocaleOverrideRefresh()`, only if `isLocaleOverrideAvailable()`.
  8. Call `registerValidationMessages()`.

  It rejects if a store cannot connect.
- **`createStop(currentServer, modules, afterStop)`** — returns the `stop()` function that a process hands to its signal handlers. It calls `shutdownInfra` with:
  - the listener from `currentServer()`;
  - a step that settles pending outbox nudges (`settleOutboxNudges`) via `settleWithin`;
  - a step that runs every module's optional `settle(timeoutMs)` hook in parallel.

  When teardown finishes, it calls `afterStop()` and clears its in-flight state. A second call while a stop is running returns the same promise instead of closing twice.

## Relationships
- **`src/infrastructure/runtime/database.ts`, `src/infrastructure/adapters/cache.ts`, `src/infrastructure/adapters/queue.ts`** — started in that order by `bootProcess`.
- **`src/app/boot-rendering.ts`** — provides `bootRendering()`, which loads files, templates, then the admin's edits. The file's comments say every scheduled job runs the same step.
- **`src/infrastructure/i18n/index.ts`** — supplies `isLocaleOverrideAvailable` and `startLocaleOverrideRefresh`.
- **`src/infrastructure/http/validation-messages.ts`** — `registerValidationMessages` runs after i18n, because the messages resolve their copy through `t`.
- **`src/app/jobs.ts` and `@kernel/registry`** — `appJobs` plus `resolveJobs(enabledModules)` (modules from `../modules`) feed `setJobStaleThresholds` in `src/infrastructure/observability/metrics-registry.ts`.
- **`src/app/workers.ts`** — `registerImageWriteback` is called during boot.
- **`src/infrastructure/runtime/server-lifecycle.ts`** — `shutdownInfra` does the actual drain and reverse-order close.
- **`src/infrastructure/runtime/settle.ts`** — `settleWithin` bounds the outbox settle step.
- **`src/kernel/outbox.ts`** — `settleOutboxNudges` waits for relay passes already started.
- **`src/app.ts` and `src/app/worker-process.ts`** — the web and worker entry points that use these exports (the neighbor graph links them). Each opens its own listener, and the worker binds its consumers last.

## Notes
- **Ordering matters.** Validation messages must register after i18n. Rendering runs before the locale-override refresh and the messages that read it. Queue start only publishes; consuming belongs to the worker.
- **Stale thresholds.** Every process exports the job stale thresholds. A process that skipped this would leave its jobs on the 48 h fallback in the alerts.
- **Locale refresh is conditional.** It starts only when an override provider exists (the `locales` module is installed). Otherwise the timer would poll nothing.
- **Image writeback is registered in both roles.** The worker runs the digest job. The web process runs it inline when the broker is unconfigured or down.
- **Shutdown ordering.** Outbox relay passes already started finish first. A lost pass is only republished a minute later by the sweep, but one cut mid-write logs errors at every deploy. Module `settle` hooks each get the whole timeout share, side by side, since each is already bounded by it.
- **Idempotent stop.** `shutdownPromise` is reset in `finally`, so a stop called after one completes will run again.
- **Docs.** The file's header points to `docs/understand/scaling.md#graceful-shutdown`.
