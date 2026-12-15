---
source: scenarios/apply.ts
source_sha256: e4a94d3a238cd7906fb9a52f67b2caf41cc48c1a6c0b2739281b6cd27d44d005
context_sha256: 8cf7045774e6788d71fd97bb7ad4d38d4967113a88d22a0d5b5a36b80d2f9284
generated_at: 2026-12-14T09:50:13.735373+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/apply.ts

## Purpose

The runner behind `npm run scenario:apply` (and `scenario:apply:reset`). It seeds a database with a named scenario's data (`db:sync` owns the schema). The file itself only does the gating, boots the app in-process, makes the connection, and makes one call into `buildScenario`. It is designed to run before the server it seeds, for example in a container boot.

## Key elements

- **`seed()`**: the main flow.
  1. Reject an unknown scenario name. It logs a warning and returns.
  2. Boot the app.
  3. Read the seed marker and decide whether to rebuild.
  4. Call `buildScenario(scenarioName)`.
  5. Clear the cache.
  6. Optionally write the description file.
  7. Mark the seed `done`.
- **`bootAppInProcess()`**: dynamically imports `../src/app`, calls `createApp()`, and calls `boot()` only (never `start()`). It stores the instance in the module-level `app` so cleanup can call `stop()`.
- **CLI flags**:
  - `--reset` empties the database first.
  - One positional scenario name (defaults to `DEFAULT_SCENARIO`).
  - `--describe-to=<file>` writes `describeSeed(scenarioName, subjects)` as JSON, creating parent directories. It writes to a file because `npm run` prints banner lines to stdout.
- **`ModuleFixturesAreMounted` type**: a compile-time check that every key of `moduleFixtures` is a `ModuleName`. The `moduleFixturesAreMounted = true` assignment exists only to force the compiler to evaluate it. It lives here because only this file and `run-server.ts` may import `src/modules.ts`.
- **Top-level gate**: if `isRelaxedEnvironment()` is true, it runs `runScript(undefined, seed, cleanup)` and then calls `process.exit(process.exitCode ?? 0)`. Otherwise it logs a refusal and exits with code 1.

## Relationships

- **Import-order side effects** (each must run before what follows):
  - `@infrastructure/config/dotenv` loads the environment.
  - `./support/scripted-environment` pins the mail and broker settings and exports `deploymentRateLimitRedisUrl`.
  - `@infrastructure/runtime/mongoose-boot` sets Mongoose defaults before any model loads.
  - `./support/development-doubles` registers the doubles a seed drives (the mail log).
- **`support/database-snapshot`**: provides `readSeedMarker`, `writeSeedMarker`, `isDatabaseEmpty`, `emptyDatabase` and `SEED_MARKER_COLLECTION`. The wipe is called as `emptyDatabase([SEED_MARKER_COLLECTION])`, so the marker survives it.
- **`scenarios/index.ts`**: provides `DEFAULT_SCENARIO`, `isScenarioName` and `buildScenario`.
- **`scenarios/accounts.ts`**: provides `describeSeed`.
- **`scenarios/module-fixtures.ts`**: imported as a type only, for the compile-time check.
- **`src/modules.ts`**: imported as a type only (`ModuleName`).
- **`src/app.ts`**: `createApp()` returns the instance that is booted and later stopped.
- **`adapters/cache`**: `clearCache()` runs after seeding.
- **`rate-limit-store`**: `clearRateLimitCounters(url)` runs on rebuild.
- **`adapters/logger`**: `logger` reports every outcome.
- **`runtime/config`**: `isRelaxedEnvironment` and `nodeEnvironment` drive the environment gate.
- **`scripts/run-script.ts`**: `runScript` wraps `seed` with an environment gate and cleanup.

## Notes

- **Refusals**:
  - It runs only where `NODE_ENV` is `development` or `test`. Unset, `staging` and `production` all refuse with exit 1. This check runs before `runScript`'s own gate so the reason is not hidden.
  - The seeded accounts carry public passwords.
- **Seed marker lifecycle**:
  - `running` is written before the first write, and `done` is the very last write.
  - A boot that finds `running` treats the earlier seed as dead and rebuilds, as `--reset` does.
  - The marker is written before the wipe so a death mid-wipe is still recognised.
- **Skip behaviour**: a marker of `done`, or a non-empty database, makes it log "Seeding skipped" and return normally (exit 0, not an error). A non-zero exit would stop a container whose database is already seeded from starting, because the compose command is `npm run db:bootstrap && <server>`.
- **Rate-limit counters on reset**:
  - Only Redis-held counters are cleared, by SCAN + DEL under the limiter's prefix, never FLUSHALL.
  - A missing `NODE_RATE_LIMIT_REDIS_URL` or an unreachable Redis only warns. It does not fail the reset.
- **Cache clearing fails open**: an unreachable Redis logs a warning, because the fixtures bypass the cache and stale responses can persist until their TTL expires.
- **Passwords** are written as plain text so the model's pre-save hook hashes them.
- **Forced exit**: `process.exit()` is used instead of `process.exitCode` because importing `src/app` can leave handles (OTel, timers) that `stop()` does not close. `stop()` has already awaited analytics and tracing shutdown. Other `runScript` callers stay on `process.exitCode`.
- **Doc-comment placement**: a doc block about cleanup and exit sits directly above the environment-gate comment block. Both attach to the final `if`, not to separate declarations.
