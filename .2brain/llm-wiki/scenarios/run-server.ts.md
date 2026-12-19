---
source: scenarios/run-server.ts
generated_at: 2026-12-19T04:24:26.796601+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/run-server.ts

## Purpose
Entry point for the `npm run demo` profile. It boots the real API against an in-memory MongoDB, seeds it from the default scenario (`furnished`, else `blank`), and serves on `NODE_PORT`. No Docker, Redis or broker is needed, because cache and queue run `disabled`. The paired frontend's dev server and e2e suite run against it instead of a hand-written mock. It passes `createApp` an extension (`./support/demo`) that mounts the control surface and builds the first scenario before listening.

## Key elements
- **`DOTENV`**: `.env` parsed in isolation with `util.parseEnv`. It never writes to `process.env`, and it is empty if no `.env` exists.
- **`shellValue(key)`**: returns a variable only if the shell set it. A value equal to `.env`'s own is treated as unset, because `development-doubles` has already loaded `.env` into `process.env`.
- **`REQUIRED_DEFAULTS`**: fallback environment for a bare checkout. It covers:
  - loopback `NODE_HOST`
  - public throwaway `NODE_ADMIN_KEY` and `NODE_PII_ENCRYPTION_KEY`
  - SMTP sender
  - legal and support details
  - `NODE_CORS_ORIGIN`, which uses `.env`'s value if set, else `localhost:8080` and `localhost:8085`
- **`FORCED_ABSENT`**: Redis and RabbitMQ variables, blanked to `''` rather than deleted. `dotenv` never overrides a key that is already present, so an empty string sticks.
- **`FORCED_MAIL_TRANSPORT`**: `'outbox'`, applied unconditionally so `GET /__test/emails` can read reset tokens.
- **`waitUntilListening(port)`**: polls `GET /` every 100 ms for up to 60 s and throws if the server never answers. It signals readiness because `createApp().start()` seeds before listening.
- **Boot chain**: `startEphemeralMongo({ startInProcess: startInProcessMongod })` runs first, then the environment is installed, then the app starts.
  - **Signal handling**: `SIGTERM` and `SIGINT` handlers call `mongo.stop()` and then `process.exit(0)`. A failed stop is logged and the process exits anyway.
  - **Environment install**: `installEnvironment` is called with these values:
    - `REQUIRED_DEFAULTS`, with the shell's value winning
    - `FORCED_ABSENT`
    - `SCRIPTED_RATE_LIMITS`, with the shell's value winning
    - `NODE_MAIL_TRANSPORT`
  - **Database URI**: `NODE_DB_URI` is the Mongo URI with its path forced to `/demo`.
  - **`NODE_URL`**: always derived from `NODE_PORT` (default 3000).

## Relationships
- `./support/development-doubles`: imported first. It loads `.env` and registers the doubles, and `shellValue` reads what it left in `process.env`.
- `@infrastructure/runtime/mongoose-boot`: imported before any model loads, since Mongoose defaults are read when schemas are built.
- `@infrastructure/config/store`: `installEnvironment` writes the config, and `currentEnvironment` reads `NODE_PORT` back. The store reads `process.env` only once, so values must be installed through it.
- `./support/ephemeral-mongo` and `./support/ephemeral-mongod`: `startEphemeralMongo` supplies the Mongo handle (`uri`, `stop()`), and `startInProcessMongod` is the in-process implementation. `NODE_TEST_MONGO_URI` switches to an external Mongo and persists the data.
- `./rate-limits`: `SCRIPTED_RATE_LIMITS` overrides rate limits for the scripted e2e run and seeder.
- `./support/demo-clock`: `installDemoClock` and `registerDemoClock` are imported to set up the movable clock behind `/__test/clock`. The visible part of the file shows the clock being installed before the app is imported.
- `src/infrastructure/adapters/logger.ts`: a graph neighbor, but the visible portion shows no direct use of it.

## Notes
- The loopback `NODE_HOST` default is deliberate. The profile uses public signing secrets and a database-wiping control surface. Override it with `NODE_HOST=0.0.0.0` only on purpose.
- Several instances can run side by side on different `NODE_PORT`s, each with its own in-memory Mongo. If they share an external Mongo through `NODE_TEST_MONGO_URI`, they share one `demo` database.
- Never `import 'dotenv/config'` here. It would load `.env`'s real rate limits and secrets.
- The process manages `NODE_ENV` itself after the imports, so the loader in `src/app/development-doubles.ts` cannot serve it.
- An in-memory instance leaves about 200 MB of data directory under the temp dir if it dies without `stop()`.
