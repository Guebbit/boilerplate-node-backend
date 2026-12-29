---
source: src/infrastructure/runtime/database.ts
source_sha256: 2ae321b8671984d6c41d2596a3b7ef30b0f832011a6875093bed42585998a52f
context_sha256: f19564df5e34af79f182ab4b29f67a4644821e6a6507c7ecdc01cbba7c4d92d3
generated_at: 2026-12-29T06:11:40.068524+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/database.ts

## Purpose
Owns the MongoDB connection lifecycle through the Mongoose singleton. It configures Mongoose globals, connects with retry and backoff, enables command monitoring, logs connection loss and recovery, and shuts the connection down. The web server, workers and scheduled-job scripts all share this one connection path. The demo profile's snapshot machinery lives elsewhere, in `scenarios/support/database-snapshot.ts`.

## Key elements
- `start(maxTimeMs?, serverSelectionTimeoutMs?)` calls `configureMongoose`, resolves the URI, and connects with `monitorCommands: true`. On failure it retries recursively on a promise chain, with no `async`/`await`.
  - Retry budget: `MAX_RETRIES` is 10, and the delay doubles from 1s up to a 30s cap, using `sleep` from `node:timers/promises`.
  - On success it calls `observeDatabaseCommands(mongoose.connection)`.
  - It also attaches the connection watchers.
- `startJob()` is `start(JOB_MAX_TIME_MS)`, for scheduled jobs.
- `stopDatabase()` sets a `stopping` flag, calls `mongoose.disconnect()`, and logs and absorbs any rejection. It has a `.finally` step, but the prompt cuts off before showing its body.
- `configureMongoose(maxTimeMs?)` does three things:
  - It calls `applyMongooseDefaults()`.
  - It sets `autoIndex` to `false` unless `isRelaxedEnvironment()`.
  - It sets the global `maxTimeMS`, defaulting to `NODE_MONGO_MAX_TIME_MS`.
- `getDatabaseUri()` returns `NODE_DB_URI` if it is truthy. Otherwise it builds `mongodb://host:port/name` from the `NODE_MONGODB_*` fragments.
- `isPermanentConnectError(error)` is true for `MongoParseError`, `MongoInvalidArgumentError`, or error code 18 (authentication failed). `start` fails fast on these instead of retrying.
- `COMMAND_MONITORING` is the `{ monitorCommands: true }` connect option.
- `JOB_MAX_TIME_MS` is 10 minutes, the per-query limit for jobs.
- `WEB_SERVER_SELECTION_TIMEOUT_MS` is 5000 ms, so web requests fail with a 503 during an outage instead of hanging for the driver's 30s.
- `watchConnection()` is private. It attaches `disconnected` and `reconnected` listeners once, guarded by the `watching` flag.

## Relationships
- **Config:** `config.ts` supplies `databaseConfig()` and `isRelaxedEnvironment()`.
- **Mongoose setup:** `mongoose-defaults.ts` provides `applyMongooseDefaults()`.
- **Metrics:** `persistence/command-metrics.ts` provides `observeDatabaseCommands`, which times the driver's command events.
- **Logging and time:** `adapters/logger.ts` is used for retry and connection-state logs. `domain-primitives/time.ts` provides `MINUTE_MS`.
- **Callers:** the file's own comments mention `start()` being called by the server, every cron script, and `createApp()`'s `boot`. The graph links it to `src/app.ts`, `src/app/process-boot.ts`, `server-lifecycle.ts` and `readiness.ts`, and to `scripts/db/*` and `scripts/ops/*`. The visible content doesn't show exactly how each of those uses it.
- **`scripts/db/sync-indexes.ts`:** the comments say it already runs with `autoIndex` false in production.

## Notes
- `maxTimeMS` is applied only to queries that don't set their own, and a query that sets `0` keeps "no limit". It does not reach `save`, `insertMany`, `bulkWrite`, `updateOne`/`updateMany`/`deleteMany`, or raw `collection.*` calls. Multi-document writes are deliberately excluded so a kill can't leave them half-applied.
- An empty `NODE_DB_URI` falls through to the host/port/name fragments on purpose. `npm run host` relies on this, and `tests/unit/scripts/db/host-scripts.test.ts` pins the behaviour.
- `serverSelectionTimeoutMs` is ignored when the URI's query string already sets `serverSelectionTimeoutMS`. The check is case-insensitive and parses the query by hand, because `new URL()` throws on multi-host URIs.
- `autoIndex` is only ever turned off, never on. Dev and test keep Mongoose's default of on.
- `start()` can run more than once, and `watchConnection` is idempotent. The `stopping` flag stops a deliberate shutdown from being logged as a connection loss.
- Permanent errors throw immediately with the original error as `cause`. Exhausting the retries throws "DB connection failed after 10 attempts".
