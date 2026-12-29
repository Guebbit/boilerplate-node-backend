---
source: src/infrastructure/runtime/database.ts
source_sha256: 2ae321b8671984d6c41d2596a3b7ef30b0f832011a6875093bed42585998a52f
context_sha256: 77fbfabf6f9cd9a7c27d1e74be9281cc412054189aaba5cab5b9733dcb0fa248
generated_at: 2026-12-29T05:22:44.375865+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/database.ts

## Purpose
Owns the MongoDB connection lifecycle through the Mongoose singleton. It applies process-wide Mongoose settings, connects with exponential-backoff retry, logs connection drops and recoveries, and shuts the pool down. Snapshot tooling for the demo profile lives elsewhere (`scenarios/support/database-snapshot.ts`).

## Key elements
- `COMMAND_MONITORING` – connect option `{ monitorCommands: true }`. It makes the driver emit command events, which `command-metrics` times.
- `isPermanentConnectError(error)` – returns true for `MongoParseError`, `MongoInvalidArgumentError`, or server error code 18 (authentication failed). These errors are not retried.
- `JOB_MAX_TIME_MS` – per-query server time limit for scheduled jobs (10 minutes).
- `WEB_SERVER_SELECTION_TIMEOUT_MS` – 5000 ms. The web process uses it so an outage becomes a 503 instead of a hang. Workers and jobs keep the driver's 30 s.
- `getDatabaseUri()` – returns `NODE_DB_URI` if it is truthy. Otherwise it builds `mongodb://host:port/name` from the `NODE_MONGODB_*` fragments.
- `configureMongoose(maxTimeMs?)` – calls `applyMongooseDefaults()`. Outside relaxed environments it sets `autoIndex` to false. It also sets the global `maxTimeMS`, which defaults to `NODE_MONGO_MAX_TIME_MS`.
- `start(maxTimeMs?, serverSelectionTimeoutMs?)` – configures Mongoose, then connects with up to 10 attempts. Backoff starts at 1 s, doubles each attempt, and is capped at 30 s. After a successful connect it calls `observeDatabaseCommands(mongoose.connection)`. It also calls `watchConnection()`. It returns a promise that resolves with no value.
- `startJob()` – `start(JOB_MAX_TIME_MS)`, for scheduled jobs and scripts.
- `stopDatabase()` – sets a `stopping` flag, calls `mongoose.disconnect()`, and logs and swallows any rejection. The rest of the implementation is cut off in the provided content.
- `watchConnection()` (private) – attaches `disconnected` and `reconnected` listeners once, guarded by a `watching` flag. The "connection lost" warning is skipped while `stopping` is set.

## Relationships
- **Imports:**
  - `logger` – retry warnings and connection events.
  - `config` – `databaseConfig`, `isRelaxedEnvironment`.
  - `mongoose-defaults` – `applyMongooseDefaults`.
  - `command-metrics` – `observeDatabaseCommands`.
  - `domain-primitives/time` – `MINUTE_MS`.
- The remaining neighbors (`src/app.ts`, `process-boot.ts`, `server-lifecycle.ts`, `readiness.ts`, the `scripts/db/*` and `scripts/ops/*` scripts, `kernel/outbox.ts`, and `modules/notes/services/crud.ts`) are listed as graph neighbors of this file. The visible portion of the file does not show how they interact with it. The comments mention `createApp()`'s `boot`, `scripts/db/sync-indexes.ts`, and cron scripts as callers or related code.

## Notes
- The truthiness check on `NODE_DB_URI` is deliberate. An empty value falls through to the host/port/name fragments, and `npm run host` relies on this. `tests/unit/scripts/db/host-scripts.test.ts` pins that behavior.
- If the URI's query string already sets `serverSelectionTimeoutMS` (matched case-insensitively), the `serverSelectionTimeoutMs` argument is ignored. The query is parsed by hand because `new URL()` fails on multi-host URIs.
- The global `maxTimeMS` applies to queries such as find, count, distinct, aggregate and `findOneAndX`. It does not apply to `save`, `insertMany`, `bulkWrite`, `updateOne`/`updateMany`/`deleteMany` or raw `collection.*` calls. A query that sets its own limit, even `0`, keeps it. Per the comments, a killed query is reported as 503 `QUERY_TIMEOUT`.
- `autoIndex` is only ever turned off (in non-relaxed environments). It is never forced on.
- Permanent connect errors fail immediately with "DB connection refused by configuration". After retries run out the error is "DB connection failed after 10 attempts". Both keep the original error as `cause`.
- The retry loop uses recursive promise chains and a non-blocking `sleep` from `node:timers/promises`, not async/await or busy-waiting.
