---
source: src/infrastructure/runtime/database.ts
source_sha256: 2ae321b8671984d6c41d2596a3b7ef30b0f832011a6875093bed42585998a52f
context_sha256: 7e3675557a7b2dcddbdb3c84f4044253e9442ee4aa773dfb3a2175f30ae10a1b
generated_at: 2026-12-14T08:03:35.117435+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/database.ts

## Purpose
Owns the MongoDB connection lifecycle for the app: configuring Mongoose globals, connecting with retry/backoff, watching connection events, and shutting the connection down. It is separate from the demo profile's snapshot machinery in `scenarios/support/database-snapshot.ts`.

## Key elements
- `COMMAND_MONITORING` — connect option `{ monitorCommands: true }`, which makes the driver emit command events that `src/infrastructure/persistence/command-metrics.ts` times.
- `isPermanentConnectError(error)` — true for `MongoParseError`, `MongoInvalidArgumentError`, or server error code 18 (authentication failed). These failures are not retried.
- `JOB_MAX_TIME_MS` — 10 minutes, the per-query server-side time limit for scheduled jobs.
- `WEB_SERVER_SELECTION_TIMEOUT_MS` — 5000 ms. The web process uses it to wait for a reachable server, so an outage surfaces as a 503 instead of a 30 s hang.
- `getDatabaseUri()` — returns `NODE_DB_URI` if it is truthy. Otherwise it builds `mongodb://host:port/name` from the `NODE_MONGODB_*` fragments.
- `configureMongoose(maxTimeMs?)` — calls `applyMongooseDefaults()`, sets `autoIndex` to false unless `isRelaxedEnvironment()`, and sets the global `maxTimeMS`. It defaults to `NODE_MONGO_MAX_TIME_MS`.
- `start(maxTimeMs?, serverSelectionTimeoutMs?)` — calls `configureMongoose`, builds the connect options, attaches connection listeners, and connects with exponential backoff. Backoff starts at 1 s, doubles each attempt, and is capped at 30 s. It makes at most 10 attempts. It throws immediately on permanent errors and throws after the retry budget is exhausted. On success it calls `observeDatabaseCommands(mongoose.connection)` and resolves with no value.
- `startJob()` — `start(JOB_MAX_TIME_MS)`, for scheduled jobs and scripts.
- `stopDatabase()` — sets a `stopping` flag, calls `mongoose.disconnect()`, and logs rejections without rethrowing. The rest of the function is cut off in the provided content.
- Internal: `watchConnection()` logs `disconnected` and `reconnected` once, guarded by the `watching` flag. `uriSetsServerSelectionTimeout()` checks whether the URI already sets that option.

## Relationships
- Imports `logger` from `src/infrastructure/adapters/logger.ts` for retry warnings and connection-event logs.
- Imports `databaseConfig` and `isRelaxedEnvironment` from `src/infrastructure/runtime/config.ts`.
- Imports `applyMongooseDefaults` from `src/infrastructure/runtime/mongoose-defaults.ts`.
- Imports `observeDatabaseCommands` from `src/infrastructure/persistence/command-metrics.ts`.
- Imports `MINUTE_MS` from `src/domain-primitives/time.ts`.
- The scripts (`scripts/db/*`, `scripts/ops/*`) and the app/boot/lifecycle files are listed as graph neighbors. The visible content does not show their exact call sites. The docs say scripts and cron jobs share the `autoIndex` guard through `start()`, and that `scripts/db/sync-indexes.ts` ran with `autoIndex` false in production.

## Notes
- An empty `NODE_DB_URI` deliberately falls through to the host/port/name fragments. `npm run host` relies on this, and `tests/unit/scripts/db/host-scripts.test.ts` pins the behavior.
- A `serverSelectionTimeoutMS` set in the URI takes precedence. The option is not passed to `connect()` in that case, because client options would override the URI.
- `maxTimeMS` applies to finds, counts, distinct, aggregates and `findOneAndX` that did not set their own limit. It does not apply to `save`, `insertMany`, `bulkWrite`, `updateOne`/`updateMany`/`deleteMany` or raw `collection.*` calls. Multi-document writes are excluded on purpose, because killing one mid-way would leave it half-applied.
- Query timeouts and server-selection failures are documented as surfacing as 503 responses through an error interpreter in the HTTP layer; that code is outside this file.
- `autoIndex` is only ever turned off, never on. Dev and test keep Mongoose's default of on.
- The retry loop uses explicit promise chains rather than `async`/`await`. It uses the promise-based `sleep` so the event loop stays free for health checks.
