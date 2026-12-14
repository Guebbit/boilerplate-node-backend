---
source: src/infrastructure/runtime/config.ts
source_sha256: 8392b875dab00db50f8c8237011ca66548aaecbdbe3b5dc9162538f6cf078aa3
context_sha256: c4185fb62f711a435999df46bbfe0826fd4e361b6f4b8ba0cd6aa0103c202922
generated_at: 2026-12-14T08:03:16.513980+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/config.ts

## Purpose
Declares the process's own configuration: which environment it runs in, how it names and logs itself, where it listens, where its MongoDB is, and its tracing settings. It also defines the single "is this not a deployment?" check that safety behaviours key off. It uses relative imports only, because `src/infrastructure/adapters/logger.ts` sits on jest's `globalSetup` import chain, where the `@infrastructure` alias does not resolve.

## Key elements
- `WORKER_ROLES` / `WorkerRole`: `'standard' | 'heavy'`, the value of `NODE_WORKER_ROLE`. `standard` takes light and external jobs, `heavy` takes heavy ones.
- `PERSONAL_FIELD_MODES`: `'hash' | 'redact' | 'plain'`, i.e. how a personal field appears in a log line.
- `nodeEnvironmentConfig`: `NODE_ENV` as a verbatim text field, so a typo like ` development` stays strict.
- `loggingConfig`: `NODE_SERVICE_NAME` (default `api`), `NODE_LOG_LEVEL` (a winston level), `NODE_LOG_PERSONAL_FIELDS` (default `hash`).
- `serverConfig`:
  - `NODE_PORT` (3000).
  - `NODE_WORKER_PORT` (3010).
  - `NODE_WORKER_ROLE` (default `standard`).
  - `NODE_HOST`.
  - `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS` (15000).
  - `NODE_SHUTDOWN_DELAY_MS` (0).
- `databaseConfig`:
  - `NODE_DB_URI`.
  - `NODE_DB_PASSWORD` (sensitive).
  - `NODE_MONGODB_HOST` (`127.0.0.1`).
  - `NODE_MONGODB_PORT` (27017).
  - `NODE_MONGODB_NAME` (`boilerplate-node-backend`).
  - `NODE_MONGO_MAX_TIME_MS` (5000).
- `tracingConfig`:
  - `OTEL_EXPORTER_OTLP_ENDPOINT`.
  - `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`.
  - `NODE_OTEL_EXPORTER_OTLP_HEADERS` (sensitive, intended for a `_FILE` secret mount).
  - `NODE_TRUSTED_INGRESS` (flag, default `false`).
- `nodeEnvironment()`: returns the raw `NODE_ENV`, or `undefined` when unset.
- `isTestEnvironment()`: true when `NODE_ENV === 'test'`. It keeps suites from opening sockets or installing signal handlers.
- `isRelaxedEnvironment()`: true only when `NODE_ENV` is exactly `development` or `test`.

## Relationships
- Built on `src/infrastructure/config/define.ts` (`defineConfig`, `isRelaxedIn`) and `src/infrastructure/config/fields.ts` (`text`, `int`, `choice`, `flag`).
- `src/infrastructure/adapters/logger.ts` reads this file, which is why the relative-import rule exists. `src/infrastructure/adapters/job-kinds.ts` is referenced for what the `standard` and `heavy` roles take.
- The other listed neighbours (`src/app.ts`, `src/app/*`, `src/infrastructure/adapters/queue.ts`, `src/infrastructure/adapters/job-drain.ts`, `scenarios/*`) are connected through the dependency graph. The file's content does not show how each uses it.

## Notes
- `isRelaxedEnvironment()` fails closed. An unset `NODE_ENV`, `staging` or a typo gets the strict behaviour. Protections such as `Secure` cookies, the seeder's refusal, production-only secrets and keeping stack traces out of logs key off it.
- `NODE_ENV` is read verbatim (no trimming or normalisation).
- Each config is a callable, e.g. `nodeEnvironmentConfig().NODE_ENV`, rather than a plain object.
- Keep this file free of `@infrastructure` alias imports.
