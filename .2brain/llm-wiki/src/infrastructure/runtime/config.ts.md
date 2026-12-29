---
source: src/infrastructure/runtime/config.ts
source_sha256: 8392b875dab00db50f8c8237011ca66548aaecbdbe3b5dc9162538f6cf078aa3
context_sha256: df54eb12db28ba8cf1b68432e1e5326ae3c3745f1f5e8719c2544f9330835838
generated_at: 2026-12-29T06:11:28.263929+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/config.ts

## Purpose
Declares the process's own configuration: which environment it runs in, how it names and logs itself, where it listens, where its MongoDB is, and its tracing settings. It also provides the single definition of "relaxed" (non-deployment) environments that safety behaviours key off. It uses relative imports only, because `adapters/logger.ts` sits on jest's `globalSetup` import chain, where the `@infrastructure` alias doesn't resolve.

## Key elements
- `nodeEnvironmentConfig`: reads `NODE_ENV` as verbatim text, so a stray space or typo stays strict.
- `loggingConfig`: `NODE_SERVICE_NAME` (default `api`), `NODE_LOG_LEVEL` (a winston level), and `NODE_LOG_PERSONAL_FIELDS` (default `hash`).
- `serverConfig`: `NODE_PORT` (3000), `NODE_WORKER_PORT` (3010), `NODE_WORKER_ROLE` (default `standard`), `NODE_HOST`, `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS` (15000) and `NODE_SHUTDOWN_DELAY_MS` (0).
- `databaseConfig`: `NODE_DB_URI`, `NODE_DB_PASSWORD` (sensitive), `NODE_MONGODB_HOST`, `NODE_MONGODB_PORT`, `NODE_MONGODB_NAME`, `NODE_MONGO_MAX_TIME_MS`.
- `tracingConfig`: `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`, `NODE_OTEL_EXPORTER_OTLP_HEADERS` (sensitive) and `NODE_TRUSTED_INGRESS` (flag, default false).
- `WORKER_ROLES` / `WorkerRole`: `'standard' | 'heavy'`. `standard` takes the light and external jobs, and `heavy` takes the heavy ones (see `adapters/job-kinds.ts`).
- `PERSONAL_FIELD_MODES`: `hash`, `redact` or `plain`, which controls how personal fields appear in log lines.
- `nodeEnvironment()`: returns the raw `NODE_ENV`, or `undefined` if unset.
- `isTestEnvironment()`: true only when `NODE_ENV === 'test'`.
- `isRelaxedEnvironment()`: true only when `NODE_ENV` is exactly `development` or `test`. It delegates to `isRelaxedIn`.

## Relationships
- Builds every config group with `defineConfig` and `isRelaxedIn` from `config/define.ts`, and with `choice`, `flag`, `int` and `text` from `config/fields.ts`.
- `adapters/logger.ts` reads this file, and that is why the relative-import constraint exists. The log level, the personal-field modes and the service name are presumably consumed there.
- `adapters/job-kinds.ts` defines which jobs go to which worker role. `WORKER_ROLES` mirrors that split.

## Notes
- `isRelaxedEnvironment()` fails closed. An unset `NODE_ENV`, `staging` or a typo gets the strict behaviour. Safety features key off it, such as `Secure` cookies, the seeder's refusal, production-only secrets and keeping stack traces out of logs.
- `isTestEnvironment()` is the guard that stops test suites from opening sockets or installing signal handlers.
- The comment on `NODE_OTEL_EXPORTER_OTLP_HEADERS` says it is meant for deployments that mount the headers as a secret file (`_FILE`).
- See `docs/operate/configuration.md#who-owns-what` and `docs/understand/security.md#one-environment-switch`.
