---
source: scenarios/run-server.ts
source_sha256: 80bf7d270b82ef5a269a23e9d4a1677b2d2b00e6d0e854034738ad52ccefbc9d
context_sha256: a72229169f51c8a7e343603f499dd012654abdb25982572114160133b2ef953d
generated_at: 2026-12-14T09:52:34.859211+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/run-server.ts

## Purpose
Entry point for the demo profile (`npm run demo`). It boots the real API against an in-memory MongoDB, seeds it from the default scenario, and serves on `NODE_PORT`, with no Docker, Redis or broker. The paired frontend's dev server and e2e suite run against it in place of a hand-written mock. Several instances can run side by side, each with its own in-memory Mongo. Nothing under `src/` knows about this profile.

## Key elements
- **Import order (load-bearing):** `./support/development-doubles` loads `.env` and registers the doubles. `mongoose-boot` must come before any model loads.
- **`DOTENV`:** `.env` parsed in isolation with `parseEnv`, with no `process.env` write. It is empty if no `.env` exists.
- **`shellValue(key)`:** returns a value only if the shell set it. A value identical to `.env`'s own is treated as unset, because `development-doubles` has already loaded `.env` into `process.env`.
- **`REQUIRED_DEFAULTS`:** fallback environment values so a bare checkout (CI) can boot. They include:
  - `NODE_ENV` and loopback `NODE_HOST` (`127.0.0.1`).
  - Public throwaway token secrets and PII/TOTP/webhook-secret encryption keys.
  - SMTP sender, legal-entity and support details.
  - `NODE_CORS_ORIGIN`, which uses `.env`'s value if set, else ports 8080 and 8085.
- **`FORCED_ABSENT`:** Redis and RabbitMQ variables, blanked to `''` so cache and queue run `disabled`.
- **`FORCED_MAIL_TRANSPORT`:** always `'outbox'`, so `GET /__test/emails` works for the e2e suite.
- **`waitUntilListening(port)`:** polls `GET /` every 100 ms for up to 60 s, then throws. A successful response means seeding is finished, because `createApp().start()` seeds before it listens.
- **Boot sequence:**
  - Calls `startEphemeralMongo({ startInProcess: startInProcessMongod })`.
  - Registers `SIGTERM`/`SIGINT` handlers that call `mongo.stop()`, log any failure, then `process.exit(0)`.
  - Calls `installEnvironment` with the defaults, forced-absent keys, scripted rate limits and the mail transport.
  - Forces the database name to `/demo` and sets `NODE_DB_URI`.
  - Goes on to derive `NODE_URL` (see the comment in the file). The rest of the file is not covered here.

## Relationships
- `./support/development-doubles`: imported first for its side effects (`.env` loading, doubles).
- `@infrastructure/runtime/mongoose-boot`: imported for its side effects before any model loads.
- `@infrastructure/config/store`: `installEnvironment` writes the effective config. The store reads the environment only once, so values must go through it. `currentEnvironment` is also imported.
- `./support/ephemeral-mongo` and `./support/ephemeral-mongod`: `startEphemeralMongo` provides the Mongo URI and `stop()`, and `startInProcessMongod` is the in-memory implementation. If `NODE_TEST_MONGO_URI` is set, an external Mongo is used instead and `stop()` is a no-op.
- `./rate-limits`: `SCRIPTED_RATE_LIMITS` overrides budgets for the e2e suite and the seeder.
- `./support/demo-clock`: `installDemoClock` and `registerDemoClock` are imported. Their use is not visible in the shown portion.
- `src/infrastructure/adapters/logger.ts`: listed as a neighbor, but no interaction is visible in the shown portion.
- It uses the `createApp` extension `./support/demo` (per the module doc) to mount the control surface and build the first scenario.

## Notes
- Shell-set values win over the defaults. A `.env` copied from `.env-example` does not count as a shell choice.
- Never use `import 'dotenv/config'` here: it would load `.env`'s real rate limits and secrets, which this profile exists to override.
- `NODE_HOST` defaults to loopback because the public hard-coded secrets and the database-wiping control surface must not be exposed on the LAN. Use `NODE_HOST=0.0.0.0` to override.
- Blanking with `''` rather than deleting keys is deliberate: `dotenv` never overrides a key that is already present.
- With an external Mongo (`NODE_TEST_MONGO_URI`), instances share one `demo` database and data persists across restarts. In-memory instances each own theirs.
- If a signal arrives and `stop()` is skipped, an in-memory data directory (about 200 MB) is left under the temp dir.
