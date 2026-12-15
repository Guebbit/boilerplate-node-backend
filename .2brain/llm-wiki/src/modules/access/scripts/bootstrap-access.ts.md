---
source: src/modules/access/scripts/bootstrap-access.ts
source_sha256: 13720b5bba2b5a972df3e90dd472642d7397344ed138fd916fb47fed4e59a6c8
context_sha256: 5954195e5d521ec59fd8c59b1b15325db26f1173fc51810e2991668da0988834
generated_at: 2026-12-14T11:07:20.212245+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/scripts/bootstrap-access.ts

## Purpose
A deploy-time setup script (`npm run tool -- access:bootstrap`) that gives a fresh production database its default site. It upserts a tenant keyed on the fixed `DEPLOYMENT_TENANT_ID`, so re-running it against an already-seeded database changes nothing. It is meant to run before `app`/`cron` start (see `compose.production.yaml`'s `setup` service).

## Key elements
- `main` — connects with `startJob()`, calls `accessService.bootstrapAccess('Default')`, then logs `Access model bootstrapped: site "<id>".` for the operator's records.
- Final `void runScript(undefined, main, stopDatabase)` — runs `main` through the shared script runner, with `stopDatabase` as cleanup. The `undefined` first argument marks this as a setup script, not a `docker/crontab` job.
- Side-effect imports at the top: `dotenv` config, then `mongoose-boot`.

## Relationships
- `scripts/run-script.ts` — `runScript` wraps `main`. It never rejects, so the floating-promise lint rule is disabled on that line.
- `src/infrastructure/config/dotenv.ts` — imported for its side effect to load environment config first.
- `src/infrastructure/runtime/mongoose-boot.ts` — imported for its side effect. It must load before any model, because Mongoose defaults are read at schema build.
- `src/infrastructure/runtime/database.ts` — supplies `startJob` (connect) and `stopDatabase` (cleanup).
- `src/modules/access/services/index.ts` — supplies `accessService`; `bootstrapAccess` does the actual upsert.
- `src/infrastructure/adapters/logger.ts` — supplies `logger`, used to report the resulting site id.

## Notes
- No `NODE_ENV` guard, unlike `scenario:apply`. That script refuses to run under production because it is not idempotent, whereas this one is.
- Preset roles need no bootstrap. They are read from `shared/rules/authorization-roles.generated.yaml` at import time and never stored.
- Import order matters: `dotenv` and `mongoose-boot` must stay before the service import.
- The site name is hardcoded as `'Default'`.
