---
source: scenarios/support/demo.ts
source_sha256: 8570bdbd2cd80f47cd43cdb59ec9b2fbf4084fa9af0c93f3b0eb1ae2ca3495e0
context_sha256: 66b454547b7680a7b91b7d9603eaf46604e2caca754035ca88c0c868dc8df1dd
generated_at: 2026-12-14T07:04:53.376719+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/demo.ts

## Purpose
The control surface for the two `scenarios/` entries that serve the paired frontend's e2e suite: `run-server.ts` (`npm run demo`, in-memory) and `run-live.ts` (`npm run e2e:live`, real Mongo, Redis and RabbitMQ). It mounts test-only `/__test/*` routes that restore named scenarios, expose seeded data, inspect mail, move a demo clock, and trigger jobs. Nothing under `src/` knows about it, so a deployed backend has no such routes. There is no auth, because both entries bind loopback only and refuse a deployment.

## Key elements
- `installDemo(app, jobs, broker?)`: mounts the control routes. It is `createApp`'s `extension.install`. It stores the optional `BrokerGate` and builds a job lever map.
- `restoreScenario(scenario?)`: public restore, passed to `createApp`. Restores are serialised through a promise queue (`restoreQueue`) so overlapping restores can't interleave. A failed restore doesn't block later ones.
- `runRestore` (internal): builds or replays the scenario, then runs these steps:
  - purges the broker
  - restores the DB rows
  - clears the mail outbox
  - resets the demo clock
  - resets rate-limit counters (in-memory, and Redis via `limitsRedisUrl()`)
  - refreshes locale overrides
  - clears the cache
- `buildOnce` (internal): builds a scenario into an emptied DB once per process, waits for the broker to quiesce, captures a `DatabaseCopy`, and caches it in `copies`. Later restores replay that copy.
- `BrokerGate`: interface with `quiesce()` and `purge()`. Only the live entry supplies it.
- `BrokerUnavailableError`: raised when the broker, or the API that counts in-flight jobs, can't be reached. The restore answers 503 and the boot refuses.
- `UnknownScenarioError`: raised for a scenario name not in the `SCENARIOS` registry, or for a non-string `scenario` field.
- `describeScenario`: backs `GET /__test/scenario` via `describeSeed`, using the current scenario and its guarantee-name-to-id map.
- `requireClock`: returns the demo clock, or answers 501 if the profile has none.
- `RESTORE_BODY` / `CLOCK_BODY`: zod schemas for `POST /__test/restore` (optional `scenario`) and `POST /__test/clock` (`advanceMs` ≥ 0).
- `jobLevers`: maps declared jobs to URL segments, with `:` replaced by `-` (`reap:orders` → `reap-orders`).

## Routes
- `POST /__test/restore`
- `GET /__test/scenario`
- `GET /__test/emails`: mounted only when the mail transport is the in-memory outbox. A live run reads Mailpit.
- `GET /__test/clock`
- `POST /__test/clock`: forward only.
- `POST /__test/jobs/:name`
- `GET /__test/jobs`
- Each module's own levers, installed via `installModuleLevers` from `./doubles/levers.generated`.

## Relationships
- `scenarios/index.ts`: supplies `DEFAULT_SCENARIO`, `isScenarioName` and `buildScenario`.
- `scenarios/accounts.ts`: `describeSeed` shapes the scenario description (including the admin key).
- `scenarios/support/database-snapshot.ts`: `emptyDatabase`, `captureDatabase`, `restoreDatabaseCopy` and the `DatabaseCopy` type.
- `scenarios/support/demo-clock.ts`: `getDemoClock()` and the `DemoClock` type, which `restoreScenario` resets and the clock routes move.
- `scenarios/support/doubles/mail-outbox.ts`: `readDemoOutbox` and `clearDemoOutbox` back the emails route and the restore clear.
- `scenarios/support/live-broker.ts`: the live entry that supplies the `BrokerGate` (inferred from `BrokerGate`'s doc comment, which describes it as what the live entry adds).
- `src/infrastructure/adapters/cache.ts`: `clearCache`.
- `src/infrastructure/adapters/config.ts`: `mailConfig`, used to decide whether the emails route is mounted.
- `src/infrastructure/adapters/limits-redis.ts`: `limitsRedisUrl`.
- `src/infrastructure/adapters/logger.ts`: `logger`.
- `src/infrastructure/http/middlewares/rate-limit-store.ts`: `resetMemoryRateLimitCounters` and `clearRateLimitCounters`.
- `src/infrastructure/http/response.ts`: `rejectResponse`, used for 400 and 501 answers.
- `src/infrastructure/i18n/index.ts`: `refreshLocaleOverrides`.
- `package.json`: holds the `demo` and `e2e:live` scripts named in the module doc.

## Notes
- Scenario state is process-global module state (`brokerGate`, `copies`, `currentScenario`, `restoreQueue`), so it is shared across the whole process.
- A scenario is built once, and every later restore replays the captured rows. The database is emptied by `emptyDatabase` on the build path and by `restoreDatabaseCopy` on the replay path, never via `dropDatabase()`. Dropping would discard index builds, so a write racing an unbuilt unique index could succeed when it should be refused.
- The clock only moves forward, and each restore returns it to real time.
- Rate-limit counters are cleared on restore because the keys are identical after a reseed.
- The job lever map is a `Map`, so segments like `constructor` can't match inherited properties.
