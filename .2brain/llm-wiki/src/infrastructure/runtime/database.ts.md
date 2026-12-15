---
source: src/infrastructure/runtime/database.ts
source_sha256: 2ae321b8671984d6c41d2596a3b7ef30b0f832011a6875093bed42585998a52f
context_sha256: e61573b1107c1a4baf38f448add8c380d90bc94776ed361b80659cc478c42dd7
generated_at: 2026-12-14T10:55:10.174651+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/database.ts

## Purpose
Owns the MongoDB connection lifecycle for the app: configuring Mongoose, connecting with retry and backoff, watching the connection, and shutting it down. It exists so the server, workers and scheduled-job scripts all share one connection path and the same safety guards. The demo profile's snapshot machinery is separate (`scenarios/support/database-snapshot.ts`).

## Key elements
- `COMMAND_MONITORING` – connect option `{ monitorCommands: true }`. It makes the driver emit command events, which `command-metrics.ts` times.
- `isPermanentConnectError(error)` – true for `MongoParseError`, `MongoInvalidArgumentError` or error code 18 (authentication failed). Retrying cannot fix these, so they fail the boot at once.
- `JOB_MAX_TIME_MS` – per-query server-side limit for scheduled jobs (10 minutes).
- `WEB_SERVER_SELECTION_TIMEOUT_MS` – 5000 ms server-selection timeout for the web process, so an outage becomes a 503 instead of a 30 s hang.
- `getDatabaseUri()` – returns `NODE_DB_URI` if it is truthy. Otherwise it builds `mongodb://host:port/name` from the `NODE_MONGODB_*` fragments.
- `configureMongoose(maxTimeMs?)` – calls `applyMongooseDefaults()`, sets the global `autoIndex` to `false` outside relaxed environments, and sets the global `maxTimeMS`. `maxTimeMs` defaults to `NODE_MONGO_MAX_TIME_MS`.
- `start(maxTimeMs?, serverSelectionTimeoutMs?)` – configures Mongoose, then connects with up to 10 attempts. Backoff starts at 1 s and doubles, capped at 30 s. On success it calls `observeDatabaseCommands(mongoose.connection)`. It also attaches the connection watchers.
- `startJob()` – `start(JOB_MAX_TIME_MS)`, for scheduled jobs and one-shot scripts.
- `stopDatabase()` – sets the `stopping` flag and calls `mongoose.disconnect()`. Rejections are logged and absorbed. A `.finally` follows, but its body is cut off in the visible content.
- Private helpers: `uriSetsServerSelectionTimeout(uri)` and `watchConnection()`.

## Relationships
- Imports `config.ts` for `databaseConfig` and `isRelaxedEnvironment`, `mongoose-defaults.ts` for `applyMongooseDefaults`, `logger.ts` for retry and connection-event logs, `command-metrics.ts` for `observeDatabaseCommands`, and `time.ts` for `MINUTE_MS`.
- The file's own docs say every entry point calls this module, including the server and cron scripts. Candidates among the neighbors are `src/app.ts`, `process-boot.ts`, `server-lifecycle.ts`, `readiness.ts`, and the `scripts/db/*` and `scripts/ops/*` scripts.
- `scenarios/support/database-snapshot.ts` is the demo-profile snapshot module the header says is a different concern.
- `scripts/db/sync-indexes.ts` is referenced in the docs: it already ran with `autoIndex` off in production.

## Notes
- An empty `NODE_DB_URI` deliberately falls through to the host/port/name fragments. `npm run host` relies on this, and `tests/unit/scripts/db/host-scripts.test.ts` pins it.
- `serverSelectionTimeoutMS` is only passed to `connect()` if the URI does not already set it. Client options would otherwise override the operator's URI setting. The URI query is parsed by hand because `new URL()` throws on multi-host URIs.
- `maxTimeMS` applies only to reads and `findOneAndX`, and only when the query set no limit of its own. It does not apply to `save`, `insertMany`, `bulkWrite`, `updateOne`/`updateMany`/`deleteMany` or raw `collection.*` calls.
- `autoIndex` is only ever turned off here, never on. In dev and test, Mongoose's default (on) stays.
- Retries use an explicit promise chain, not async/await. Delays use `node:timers/promises` so the event loop stays free for health checks.
- `watchConnection()` runs once, guarded by the `watching` flag. It logs `disconnected` unless `stopDatabase` is closing the pool, and it logs `reconnected`.
- `// Stryker disable` comments wrap the logging calls to exclude them from mutation testing.
