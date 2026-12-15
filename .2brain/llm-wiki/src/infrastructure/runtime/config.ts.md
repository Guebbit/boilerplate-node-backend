---
source: src/infrastructure/runtime/config.ts
source_sha256: 8392b875dab00db50f8c8237011ca66548aaecbdbe3b5dc9162538f6cf078aa3
context_sha256: c4185fb62f711a435999df46bbfe0826fd4e361b6f4b8ba0cd6aa0103c202922
generated_at: 2026-12-14T10:54:59.517331+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/config.ts

## Purpose
Declares the process's own configuration: which environment it runs in, how it names and logs itself, where it listens, where its MongoDB is, and its tracing settings. It also defines the single "is this not a deployment?" check that every safety behaviour keys off. It uses relative imports only, because `src/infrastructure/adapters/logger.ts` is on jest's `globalSetup` import chain, where the `@infrastructure` alias does not resolve.

## Key elements
- `nodeEnvironmentConfig`: `NODE_ENV` as a `text` field with `verbatim: true`, so a typo such as a stray space stays strict.
- `loggingConfig`: `NODE_SERVICE_NAME` (default `api`), `NODE_LOG_LEVEL` (a choice of the winston levels), and `NODE_LOG_PERSONAL_FIELDS` (default `hash`).
- `serverConfig`:
  - `NODE_PORT` (default 3000).
  - `NODE_WORKER_PORT` (default 3010).
  - `NODE_WORKER_ROLE` (default `standard`).
  - `NODE_HOST`.
  - `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS` (default 15000).
  - `NODE_SHUTDOWN_DELAY_MS` (default 0).
- `databaseConfig`:
  - `NODE_DB_URI`.
  - `NODE_DB_PASSWORD` (marked `sensitive`).
  - `NODE_MONGODB_HOST` (default `127.0.0.1`).
  - `NODE_MONGODB_PORT` (default 27017).
  - `NODE_MONGODB_NAME` (default `boilerplate-node-backend`).
  - `NODE_MONGO_MAX_TIME_MS` (default 5000).
- `tracingConfig`:
  - `OTEL_EXPORTER_OTLP_ENDPOINT` and `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`.
  - `NODE_OTEL_EXPORTER_OTLP_HEADERS` (marked `sensitive`; the comment says it is for deployments that mount the headers as a `_FILE` secret).
  - `NODE_TRUSTED_INGRESS` (flag, default `false`).
- `WORKER_ROLES` / `WorkerRole`: `'standard' | 'heavy'`. `standard` takes the light and external jobs, `heavy` takes the heavy ones (see `src/infrastructure/adapters/job-kinds.ts`).
- `PERSONAL_FIELD_MODES`: `hash`, `redact` or `plain`, controlling how a personal field appears in a log line.
- `nodeEnvironment()`: returns the raw `NODE_ENV`, or `undefined` when unset.
- `isTestEnvironment()`: true only when `NODE_ENV === 'test'`. It keeps a suite from opening sockets or installing signal handlers.
- `isRelaxedEnvironment()`: delegates to `isRelaxedIn({ NODE_ENV })`. It is true only for exactly `development` or `test`.

## Relationships
- Built on `src/infrastructure/config/define.ts` (`defineConfig`, `isRelaxedIn`) and `src/infrastructure/config/fields.ts` (`text`, `int`, `choice`, `flag`).
- `src/infrastructure/adapters/logger.ts` reads this file, which is why the file restricts itself to relative imports.
- `src/infrastructure/adapters/job-kinds.ts` is the reference for what the `standard` and `heavy` worker roles handle.
- Other neighbors in the graph (`src/app.ts`, `src/app/config.ts`, `src/app/worker-process.ts`, `src/app/workers.ts`, `src/infrastructure/adapters/queue.ts`, `src/infrastructure/adapters/job-drain.ts` and others) are related through the dependency graph. The file content does not show how each one uses these exports.

## Notes
- Fail closed: `isRelaxedEnvironment()` is the one definition of "not a deployment". An unset, `staging` or mistyped `NODE_ENV` gets the strict behaviour. Protections that key off it include `Secure` cookies, the seeder's refusal, production-only secrets and keeping stack traces out of logs.
- `NODE_ENV` is read verbatim (no normalisation) for the same reason.
- Docs: `docs/operate/configuration.md#who-owns-what` and `docs/understand/security.md#one-environment-switch`.
