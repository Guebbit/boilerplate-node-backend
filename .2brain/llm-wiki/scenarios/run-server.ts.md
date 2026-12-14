---
source: scenarios/run-server.ts
generated_at: 2026-12-14T07:04:11.094579+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/run-server.ts

## Purpose
Entry point for the demo profile (`npm run demo`): boots the real API against an in-memory MongoDB, seeds it from the default scenario, and serves on `NODE_PORT`. It needs no Docker, Redis, or broker (cache and queue run `disabled`). It is what the paired frontend's dev server and e2e suite run against instead of a hand-written mock. It passes `createApp` an extension (`./support/demo`) that mounts the control surface and builds the first scenario before listening, so nothing under `src/` knows about it.

## Key elements
- **`DOTENV`**: `.env` parsed in isolation with `parseEnv`, with no write to `process.env`. It is empty if the file is missing.
- **`shellValue(key)`**: returns a variable's value only if the shell set it. A value equal to the `.env` copy does not count, because `development-doubles` has already loaded `.env` into `process.env`.
- **`REQUIRED_DEFAULTS`**: fallback environment for a bare checkout. It covers:
  - `NODE_ENV=development`
  - loopback `NODE_HOST`
  - throwaway `NODE_ADMIN_KEY` and `NODE_PII_ENCRYPTION_KEY`
  - SMTP sender
  - legal and support details
  - `NODE_CORS_ORIGIN` (`.env`'s value, else `http://localhost:8080,http://localhost:8085`)
- **`FORCED_ABSENT`**: Redis and RabbitMQ variables, set to `''` so external services stay off.
- **`FORCED_MAIL_TRANSPORT`**: `'outbox'`, applied unconditionally. The e2e suite reads reset tokens through `GET /__test/emails`.
- **`waitUntilListening(port)`**: polls `GET /` every 100 ms, for up to 60 s, until the server answers. A response means the scenario is already seeded, because `createApp().start()` seeds before it listens.
- **Boot sequence**: `startEphemeralMongo({ startInProcess: startInProcessMongod })`, then:
  - Registers `SIGTERM`/`SIGINT` handlers that call `mongo.stop()` and then exit 0.
  - Calls `installEnvironment` with defaults, forced-absent keys, scripted rate limits, and the mail transport.
  - Forces the DB URI to the `/demo` database.
  - Derives `NODE_URL` from `NODE_PORT`.
  - Goes on to the demo clock step, which the provided source cuts off.

## Relationships
- `./support/development-doubles`: imported first. It loads `.env` and registers the doubles, and `shellValue` depends on what it leaves in `process.env`.
- `@infrastructure/runtime/mongoose-boot`: imported before any model loads, because Mongoose defaults are read at schema build.
- `@infrastructure/config/store`: provides `installEnvironment` and `currentEnvironment`. The config store reads `process.env` only once, so all overrides go through it.
- `./support/ephemeral-mongo` (`startEphemeralMongo`) and `./support/ephemeral-mongod` (`startInProcessMongod`): supply the database and its `stop()` cleanup.
- `./rate-limits`: `SCRIPTED_RATE_LIMITS` relaxes limits for the e2e suite and the seeder. A shell-set value still wins.
- `./support/demo-clock`: `installDemoClock` and `registerDemoClock` back the movable `/__test/clock`. The source is cut off before their use.
- `src/infrastructure/adapters/logger.ts`: a graph neighbor, but its use is not visible in the provided source.

## Notes
- Precedence for defaults and rate limits is shell value, then the profile default. A `.env` value does not count unless it differs from the shell-visible copy.
- `NODE_DB_URI` always points at the `demo` database. With `NODE_TEST_MONGO_URI` set to an external Mongo, the demo persists across restarts and instances share that database.
- `NODE_URL` is always derived from the port, never defaulted. A stale `.env` value would otherwise break OAuth redirect and email links on every non-default port.
- The host is loopback by default. Tokens use a public secret and the control surface can wipe the database, so `NODE_HOST=0.0.0.0` should be a deliberate choice.
- Service variables are blanked rather than deleted, because `dotenv` never overrides a key that is already present, even as an empty string.
- Several instances can run side by side on different `NODE_PORT` values, each with its own in-memory Mongo.
- Without the signal handlers, each boot would leave about 200 MB of data directory under the temp dir.
