---
source: src/infrastructure/runtime/config.ts
source_sha256: 8392b875dab00db50f8c8237011ca66548aaecbdbe3b5dc9162538f6cf078aa3
context_sha256: df54eb12db28ba8cf1b68432e1e5326ae3c3745f1f5e8719c2544f9330835838
generated_at: 2026-12-29T05:22:33.316744+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/config.ts

## Purpose
Declares the process's own configuration: which environment it runs in, how it names and logs itself, where it listens, where MongoDB is, and where traces go. It also exposes the helpers that decide whether the process counts as a "deployment" or a relaxed (development/test) environment. It uses relative imports only, because `adapters/logger.ts` sits on jest's `globalSetup` import chain, where the `@infrastructure` alias doesn't resolve, and the logger reads this file.

## Key elements
- `WORKER_ROLES` / `WorkerRole`: `'standard' | 'heavy'`, the value of `NODE_WORKER_ROLE`. `standard` takes the light and external jobs and `heavy` takes the heavy ones (see `adapters/job-kinds.ts`).
- `PERSONAL_FIELD_MODES`: `'hash' | 'redact' | 'plain'`, which controls how a personal field appears in a log line.
- `nodeEnvironmentConfig`: defines `NODE_ENV` as a `verbatim` text field, so a typo such as a stray space is not normalised away and stays strict.
- `loggingConfig`:
  - `NODE_SERVICE_NAME` defaults to `'api'`.
  - `NODE_LOG_LEVEL` is a choice of the winston levels (`error` … `silly`) with no default.
  - `NODE_LOG_PERSONAL_FIELDS` defaults to `'hash'`.
- `serverConfig`:
  - `NODE_PORT` defaults to 3000 and `NODE_WORKER_PORT` to 3010, both limited to 1–65535.
  - `NODE_WORKER_ROLE` defaults to `'standard'`.
  - `NODE_HOST` is a text field.
  - `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS` defaults to 15000 (min 1).
  - `NODE_SHUTDOWN_DELAY_MS` defaults to 0.
- `databaseConfig`:
  - `NODE_DB_URI` is a text field.
  - `NODE_DB_PASSWORD` is marked `sensitive`.
  - `NODE_MONGODB_HOST` defaults to `127.0.0.1`, `NODE_MONGODB_PORT` to 27017 and `NODE_MONGODB_NAME` to `boilerplate-node-backend`.
  - `NODE_MONGO_MAX_TIME_MS` defaults to 5000.
- `tracingConfig`:
  - `OTEL_EXPORTER_OTLP_ENDPOINT` and `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` are text fields.
  - `NODE_OTEL_EXPORTER_OTLP_HEADERS` is `sensitive`. A comment says it is meant for deployments that mount the headers as a secret file (`_FILE`).
  - `NODE_TRUSTED_INGRESS` is a flag that defaults to `false`. Its description says it controls whether inbound trace context is trusted.
- `nodeEnvironment()`: returns the raw `NODE_ENV`, or `undefined` when unset.
- `isTestEnvironment()`: true only when `NODE_ENV === 'test'`. It keeps a test suite from opening sockets or installing signal handlers.
- `isRelaxedEnvironment()`: true only when `NODE_ENV` is exactly `development` or `test`. It delegates to `isRelaxedIn` from `config/define`.

## Relationships
- Builds on `src/infrastructure/config/define.ts` (`defineConfig`, `isRelaxedIn`) and `src/infrastructure/config/fields.ts` (`text`, `int`, `choice`, `flag`).
- `adapters/logger.ts` reads this file, which is why it has to use relative imports. `adapters/log-scrub.ts` is related to the personal-field log modes.
- `adapters/job-kinds.ts` defines the jobs that `WORKER_ROLES` splits between worker roles.
- Appears in the graph with `src/app.ts`, `src/app/config.ts`, `src/app/worker-process.ts` and `src/app/workers.ts`, which are the likely consumers of the server, worker and role settings. The file content does not show how they use it.

## Notes
- `isRelaxedEnvironment()` fails closed. An unset `NODE_ENV`, `staging` or a typo gets the strict behaviour. Checks such as `Secure` cookies, the seeder's refusal, production-only secrets and keeping stack traces out of logs are documented as keying off this one function.
- Docs referenced in the file: `docs/operate/configuration.md#who-owns-what` and `docs/understand/security.md#one-environment-switch`.
