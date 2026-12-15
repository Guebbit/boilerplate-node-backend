---
source: scenarios/support/demo.ts
source_sha256: ca4d6391a4ae18d7b3f2c657c6d0b7460e8a5f158fa9a1adbafb0a155c8e5fed
context_sha256: 66b454547b7680a7b91b7d9603eaf46604e2caca754035ca88c0c868dc8df1dd
generated_at: 2026-12-14T09:53:22.726839+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/demo.ts

## Purpose

Defines the `/__test/*` control surface used by the paired frontend's e2e suite. It serves two `scenarios/` entries: `run-server.ts` (`npm run demo`, in-memory) and `run-live.ts` (`npm run e2e:live`, real Mongo, Redis and RabbitMQ). Both pass `installDemo` and `restoreScenario` to `createApp`. Nothing under `src/` knows about it, so a deployed backend has no such routes. There is no auth, because both entries bind loopback only and refuse a deployment.

## Key elements

- `installDemo(app, jobs, broker?)`: mounts the control routes on the Express app. It stores the optional `BrokerGate` and builds the job lever lookup from the declared jobs. Routes documented in the header:
  - `POST /__test/restore`
  - `GET /__test/scenario`
  - `GET /__test/emails` (only mounted when the mail transport is the in-memory outbox)
  - `GET /__test/clock` and `POST /__test/clock` (forward only, via `advanceMs`)
  - `POST /__test/jobs/:name`
  - `GET /__test/jobs`
  
  It also installs each module's own levers through `installModuleLevers`.
- `restoreScenario(scenario?)`: the exported restore entry point. It queues `runRestore` behind any restore already running. A failed restore does not block later ones, and each caller still sees its own outcome.
- `runRestore` (internal): the restore sequence:
  1. Get the scenario from `buildOnce`.
  2. Purge broker queues (if a gate exists).
  3. Restore the database copy.
  4. Clear the mail outbox.
  5. Reset the demo clock.
  6. Reset in-memory rate-limit counters.
  7. Clear Redis rate-limit counters.
  8. Refresh locale overrides.
  9. Clear the cache.
- `buildOnce` (internal): builds a scenario once per process and caches the result in `copies`. It empties the database, runs `buildScenario`, quiesces the broker, then captures the database. A repeat restore replays the captured rows instead of rebuilding.
- `UnknownScenarioError`: thrown for a scenario name that the `SCENARIOS` registry does not carry, or for a non-string `scenario` field.
- `BrokerUnavailableError`: thrown when the broker, or the API that counts its in-flight jobs, cannot be reached. The restore answers 503 and the boot refuses.
- `BrokerGate`: an interface with `quiesce()` and `purge()`. The live entry supplies it, and the in-memory demo passes none.
- `describeScenario` (internal): backs `GET /__test/scenario`. It calls `describeSeed` with the current scenario name and its guarantee-name-to-id map.
- `requireClock` (internal): returns the demo clock, or answers 501 "this profile has no demo clock".
- `RESTORE_BODY` and `CLOCK_BODY`: zod schemas for the restore and clock POST bodies. `CLOCK_BODY` requires a non-negative `advanceMs`.
- `jobLevers`: maps each declared job to a URL segment, with `:` replaced by `-` (`reap:orders` becomes `reap-orders`).

## Relationships

- `scenarios/index.ts`: supplies `DEFAULT_SCENARIO`, `isScenarioName` and `buildScenario`.
- `scenarios/accounts.ts`: `describeSeed` renders the logins and row ids, so the frontend keeps no second copy of a password.
- `scenarios/support/database-snapshot.ts`: `emptyDatabase`, `captureDatabase`, `restoreDatabaseCopy` and the `DatabaseCopy` type.
- `scenarios/support/demo-clock.ts`: `getDemoClock` and the `DemoClock` type. The restore resets the clock.
- `scenarios/support/doubles/mail-outbox.ts`: `readDemoOutbox` and `clearDemoOutbox` for the emails route and the restore.
- `scenarios/support/live-broker.ts`: the live entry's broker gate, which matches the `BrokerGate` shape.
- `src/infrastructure/adapters/cache.ts`: `clearCache` on restore.
- `src/infrastructure/adapters/config.ts`: `mailConfig`.
- `src/infrastructure/adapters/limits-redis.ts`: `limitsRedisUrl`, used to clear Redis rate-limit counters.
- `src/infrastructure/adapters/logger.ts`: `logger`.
- `src/infrastructure/http/middlewares/rate-limit-store.ts`: `resetMemoryRateLimitCounters` and `clearRateLimitCounters`.
- `src/infrastructure/http/response.ts`: `rejectResponse` for 400 and 501 answers.
- `src/infrastructure/i18n/index.ts`: `refreshLocaleOverrides` after a restore.
- `src/infrastructure/i18n/overrides.ts`: a neighbor in the dependency graph.
- `package.json`: holds the `demo` and `e2e:live` scripts named in the header.

## Notes

- Restore never uses `dropDatabase()`. That would clear each model's index build, so a write racing an unbuilt unique index could succeed when it should be refused. `emptyDatabase` is used instead.
- Restores are serialised through `restoreQueue`. Concurrent restores would interleave their writes, and two replays of the same copy would collide on `_id`.
- The database is emptied once per restore. On the build path `buildOnce` empties it, and on a replay `restoreDatabaseCopy` does.
- The broker is quiesced before the snapshot, so a row a worker is about to rewrite is not captured. It is purged before the rows go back, so a job queued by the previous spec cannot run against the restored database.
- The clock only moves forward. A restore returns it to real time.
- Module state (`brokerGate`, `copies`, `currentScenario`, `restoreQueue`) lives at file level, so it is per process.
- Job lookup uses a `Map` so an arbitrary URL segment can never match an inherited property such as `constructor`.
