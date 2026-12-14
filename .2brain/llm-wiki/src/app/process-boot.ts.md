---
source: src/app/process-boot.ts
source_sha256: 1fb05994340f073eff72f1aca5abba684daa07f0ba0c2f8c5463167a8807accf
context_sha256: c51dc7a0f8d8902fa25a0af523ab0df2934a68d01264d5d7e7f72eb237a16091
generated_at: 2026-12-14T07:36:43.779630+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/process-boot.ts

## Purpose
Holds the startup and shutdown sequences shared by the web process and the worker process, so the two cannot drift: a step added for one is a step the other has. It connects the stores and queue, boots rendering and validation messages, and builds the graceful stop. It does not bind consumers (the worker's last step) or open a listener (each process does that itself).

## Key elements
- **`bootProcess(serverSelectionTimeoutMs?)`**: returns a `Promise<void>` that runs these steps in order:
  1. `startDatabase`, passing the optional server-selection timeout.
  2. `startCache`.
  3. `startQueue`. This publishes only; consuming is the worker's job.
  4. `registerImageWriteback()`, which runs in both roles, with or without a broker.
  5. `setJobStaleThresholds([...appJobs, ...resolveJobs(enabledModules)])`, so alerts do not fall back to the 48 h default.
  6. `bootRendering()`.
  7. `startLocaleOverrideRefresh()`, only if `isLocaleOverrideAvailable()`.
  8. `registerValidationMessages()`.

  It rejects if a store cannot connect.
- **`createStop(currentServer, modules, afterStop)`**: returns the `stop` function that the process hands to its signal handlers.
  - It calls `shutdownInfra` with the process's listener, which drains first. The stores then close in the reverse of startup order.
  - Two settle callbacks are passed to `shutdownInfra`. The first waits for in-flight outbox relay passes via `settleWithin(new Set([settleOutboxNudges()]), timeoutMs)`. The second runs every enabled module's optional `settle(timeoutMs)` hook in parallel.
  - A second call returns the in-flight shutdown promise instead of closing twice.
  - When the teardown settles, it calls `afterStop()` and clears the cached promise.

## Relationships
- **Infrastructure startup**: uses `database` (`start`), `adapters/cache`, and `adapters/queue`.
- **Shutdown**: uses `shutdownInfra` from `runtime/server-lifecycle` and `settleWithin` from `runtime/settle`.
- **`./boot-rendering`**: `bootRendering()` handles files, templates, and admin copy. The source comments say every scheduled job runs this same step.
- **`./jobs` and `@kernel/registry`**: `appJobs` plus `resolveJobs(enabledModules)` feed `setJobStaleThresholds` in `observability/metrics-registry`.
- **`./workers`**: `registerImageWriteback` is called during boot.
- **i18n and validation**: `i18n/index` supplies the locale-override check and refresh. `http/validation-messages` registers the messages afterward.
- **`@kernel/outbox`**: `settleOutboxNudges` is used during stop.
- **`../modules`**: supplies `enabledModules`.
- **Callers**: `src/app.ts` (web) and `src/app/worker-process.ts` (worker) are graph neighbors, and this file's header says both processes share it.

## Notes
- Step order matters. Validation messages are registered after i18n because the map resolves its copy through `t`. Registering them earlier would install a translator with no dictionary.
- The locale-override refresh timer starts only when a provider exists (the `locales` package installed). Otherwise it would be a timer with nothing to poll.
- Outbox relay passes are awaited on shutdown. A lost pass is only published a minute later by the sweep, but one cut mid-write logs errors at every deploy.
- Each module `settle` hook receives the full timeout share and runs side by side, because each hook is already bounded by it.
- Shutdown design is documented in `docs/understand/scaling.md#graceful-shutdown`.
