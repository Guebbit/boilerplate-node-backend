---
source: scenarios/run-server.ts
source_sha256: 7fcc9e2b556ea5a0c456fcd41a682aa67ac4827c2ea9876545d9ab833a88a42e
context_sha256: a72229169f51c8a7e343603f499dd012654abdb25982572114160133b2ef953d
generated_at: 2026-12-24T04:14:54.492028+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/run-server.ts

## Purpose
Entry point for the demo profile (`npm run demo`). It boots the real API against an in-memory MongoDB, seeds it from the default scenario (`DEFAULT_SCENARIO` in `@scenarios/index`: `furnished`, else `blank`), and serves on `NODE_PORT`. No Docker, Redis or broker is needed, because cache and queue run `disabled`. The paired frontend's dev server and e2e suite run against it instead of a hand-written mock. It hands `createApp` an extension (`./support/demo`) that mounts the control surface and builds the first scenario before listening. Nothing under `src/` knows about that extension.

## Key elements
- **Import order (load-bearing):** `./support/development-doubles` comes first. It loads `.env` and registers the doubles. `@infrastructure/runtime/mongoose-boot` follows, before any model loads, because Mongoose defaults are read at schema build.
- **`DOTENV`:** `.env` parsed in isolation with `util.parseEnv`, with no write to `process.env`. A missing file gives an empty object.
- **`shellValue(key)`:** returns a value only if the shell set it. A value equal to the `.env` file's own value counts as unset, so a copy of `.env-example` is not mistaken for a shell choice.
- **`REQUIRED_DEFAULTS`:** fallback env values for a bare checkout. They cover `NODE_ENV=development`, loopback `NODE_HOST`, throwaway admin and PII keys, the SMTP sender, legal and support details, and `NODE_CORS_ORIGIN`. The CORS default is `.env`'s value, else `http://localhost:8080,http://localhost:8085`.
- **`FORCED_ABSENT`:** Redis and RabbitMQ URL, host and port keys, blanked to `''`.
- **`FORCED_MAIL_TRANSPORT`:** `'outbox'`, which is always forced.
- **`waitUntilListening(port)`:** polls `GET /` every 100 ms for up to 60 s, then throws.
- **Boot sequence:** `startEphemeralMongo({ startInProcess: startInProcessMongod })` runs first, then the environment is installed and the app starts on top of it.

## Relationships
- `./support/development-doubles`: loads `.env` and registers the doubles first. Its effect on the environment is what `shellValue` reads back.
- `@infrastructure/runtime/mongoose-boot`: imported for its side effect, before any model loads.
- `@infrastructure/config/store`: `installEnvironment` writes the resolved values, and `currentEnvironment` reads `NODE_PORT`.
- `./support/ephemeral-mongo` (`startEphemeralMongo`): provides the Mongo handle, with a `uri` and a `stop()`. It uses `NODE_TEST_MONGO_URI` for an external Mongo.
- `./support/ephemeral-mongod` (`startInProcessMongod`): passed in as the in-process Mongo starter.
- `./rate-limits` (`SCRIPTED_RATE_LIMITS`): relaxed rate limits for scripted e2e and seeder traffic. A value the shell set explicitly wins.
- `./support/demo-clock` (`installDemoClock`, `registerDemoClock`): imported for the movable clock behind `/__test/clock`. The visible code stops before it uses them.
- `src/infrastructure/adapters/logger.ts`: a graph neighbor, but no use of it is visible in the shown portion of the file.

## Notes
- **Environment precedence:** shell value, then the `REQUIRED_DEFAULTS` fallback. `FORCED_ABSENT`, `FORCED_MAIL_TRANSPORT`, `NODE_DB_URI` and `NODE_URL` override unconditionally.
- **Blanking vs deleting:** external-service keys are set to `''` rather than deleted. `dotenv` never overrides a key that is already present, including an empty string, so blanking is what stops `.env` values from returning.
- **Config store timing:** the store reads `process.env` once, so values must go through `installEnvironment`, not `process.env` writes.
- **Database name:** always `demo`, including with an external `NODE_TEST_MONGO_URI`, so data persists across restarts. Several instances then share that one database. In-memory instances each own theirs.
- **`NODE_URL`:** always derived from `NODE_PORT`, so OAuth redirects and emailed links point at the right instance when several run side by side.
- **Loopback bind:** `NODE_HOST` defaults to `127.0.0.1` because the tokens use a public secret and the control surface can wipe the database.
- **Shutdown:** SIGTERM and SIGINT call `mongo.stop()` to remove the in-memory data directory (about 200 MB per boot). A stop failure is logged and the process still exits 0.
- **Readiness:** a successful poll means seeding is done, because `createApp().start()` seeds before it listens.
