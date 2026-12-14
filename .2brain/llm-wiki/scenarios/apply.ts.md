---
source: scenarios/apply.ts
source_sha256: 73ab0ac9fd89cc45aff32c543179374220e42f5798ae9101fa06adef1b7fb8be
context_sha256: 8cf7045774e6788d71fd97bb7ad4d38d4967113a88d22a0d5b5a36b80d2f9284
generated_at: 2026-12-14T07:02:27.255032+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/apply.ts

## Purpose
The runner behind `npm run scenario:apply` (and `scenario:apply:reset`). It seeds a database with a named scenario's data (`db:sync` owns the schema). It boots the app in-process, enforces safety gates, calls `buildScenario`, then clears caches and records completion. It is the runner only. The scenario contents live in the `scenarios/index.ts` registry.

## Key elements
- **`seed()`**: the main flow.
  1. Reject an unknown scenario name. This only logs a warning and returns.
  2. Boot the app.
  3. Read the seed marker and decide whether to rebuild.
  4. On rebuild, write `running`, empty the database (keeping the marker collection), and clear the rate-limit counters.
  5. On a non-rebuild with a `done` marker or a non-empty database, log and skip. Otherwise write `running`.
  6. Call `buildScenario(scenarioName)`.
  7. Clear the cache.
  8. Optionally write the description file.
  9. Write `done`.
- **`bootAppInProcess()`**: dynamically imports `../src/app`, calls `createApp()`, and runs `boot()` only, never `start()`. It stores the instance in the module-level `app` so cleanup can stop it.
- **CLI args**:
  - `--reset` forces a rebuild.
  - The one positional argument is the scenario name, defaulting to `DEFAULT_SCENARIO`.
  - `--describe-to=<file>` writes the JSON from `describeSeed(scenarioName, subjects)` (the admin key and subject ids). It uses a file because `npm run` pollutes stdout, and it creates parent directories.
- **`ModuleFixturesAreMounted` / `moduleFixturesAreMounted`**: a compile-time check that every `moduleFixtures` key is a `ModuleName`. It has no runtime effect. Its location is forced by the ESLint boundary rules, so `scenarios/index.ts` can't hold it.
- **Entry gate**: if `isRelaxedEnvironment()` is true, it runs `runScript(undefined, seed, stop)` and then calls `process.exit`. Otherwise it logs a warning and exits with code 1.

## Relationships
- **`scenarios/index.ts`**: provides `DEFAULT_SCENARIO`, `isScenarioName` and `buildScenario`.
- **`scenarios/accounts.ts`**: provides `describeSeed`.
- **`scenarios/module-fixtures.ts`**: imported as a type only, for the mounted-module check.
- **`scenarios/support/database-snapshot.ts`**: provides the seed marker helpers (`readSeedMarker`, `writeSeedMarker`, `SEED_MARKER_COLLECTION`), `emptyDatabase` and `isDatabaseEmpty`.
- **`scenarios/support/scripted-environment.ts`**: imported early for its side effect of pinning mail and broker settings. It also supplies `deploymentRateLimitRedisUrl`.
- **`scenarios/support/development-doubles.ts`**: imported for its side effect of registering the doubles a seed drives, such as the mail log.
- **`scripts/run-script.ts`**: `runScript` wraps `seed` with a cleanup callback.
- **`src/app.ts`**: `createApp().boot()` and `stop()`.
- **`src/modules.ts`**: supplies the `ModuleName` type.
- **`src/infrastructure/adapters/cache.ts`**: `clearCache()`.
- **`src/infrastructure/adapters/logger.ts`**: `logger`.
- **`src/infrastructure/config/dotenv.ts`**: imported first, for its side effect of loading the environment.
- **`src/infrastructure/http/middlewares/rate-limit-store.ts`**: `clearRateLimitCounters`.
- **`src/infrastructure/runtime/config.ts`**: `isRelaxedEnvironment` and `nodeEnvironment`.
- **`src/infrastructure/runtime/mongoose-boot.ts`**: imported for its side effect, before any model loads.

## Notes
- **Import order matters.** The imports are `dotenv`, then `scripted-environment`, then `mongoose-boot` (Mongoose defaults are read at schema build), then `development-doubles`. All of these run before the app is imported.
- **Environment gate.**
  - Only `development` and `test` pass. An unset value, `staging` and `production` are refused with exit code 1.
  - The gate runs before `runScript`, so `runScript`'s own environment gate doesn't mask the reason for the refusal.
- **Seed marker semantics.**
  - `running` is written before the first write and `done` is the very last write.
  - A `running` marker at boot means the previous seed died, so the runner rebuilds as if `--reset` had been passed.
  - The wipe keeps the marker collection, so a crash mid-wipe is still detected.
- **Skips exit successfully.** A skip because the database is seeded returns normally rather than throwing. The compose command is `npm run db:bootstrap && <start the server>`, so a non-zero exit would keep the container from starting.
- **Fail-open cleanup.**
  - A Redis failure never fails the seed. An unreachable cache, an unreachable Redis or a missing `NODE_RATE_LIMIT_REDIS_URL` each produces only a warning.
  - Rate-limit counters are cleared only on a rebuild, and only when Redis is configured. The clear is a SCAN + DEL under the limiter's prefix, never FLUSHALL.
- **Plain-text passwords.** Fixtures use them because the model's pre-save hook hashes them.
- **Forced exit.** The process ends with `process.exit()` because importing the app leaves handles that `stop()` can't vouch for (the OTel SDK, third-party timers). `stop()` is awaited first, and it has already flushed analytics and tracing.
- **Unknown scenario name.** `seed()` logs a warning and returns without throwing, so the exit code is 0.
