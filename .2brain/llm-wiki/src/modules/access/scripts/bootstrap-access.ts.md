---
source: src/modules/access/scripts/bootstrap-access.ts
source_sha256: 3ada7963fcd14d02285ae789fbece816c2940f37a31f8eb4bfd68e801c978079
context_sha256: 5954195e5d521ec59fd8c59b1b15325db26f1173fc51810e2991668da0988834
generated_at: 2026-12-29T06:15:24.784555+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/scripts/bootstrap-access.ts

## Purpose
A deploy-time setup script (`npm run tool -- access:bootstrap`) that gives a fresh production database its default site (tenant). The write is an upsert keyed on the fixed `DEPLOYMENT_TENANT_ID`, so it is idempotent and safe to run against an already-seeded database. That is why it needs no `NODE_ENV` guard, unlike `scenario:apply`. It runs before `app`, `worker`, `worker-heavy` and `cron` start, as the `setup` service in `compose.production.yaml`.

## Key elements
- `main()` is the only function. It calls `startJob()`, then `accessService.bootstrapAccess('Default')`, then logs `Access model bootstrapped: site "<id>".` with the tenant's `_id`.
- The last line, `void runScript(undefined, main, stopDatabase)`, runs `main` through the shared script runner. `stopDatabase` is passed as the cleanup step.
- Side-effect imports at the top load the dotenv config and `mongoose-boot`.

## Relationships
- `@infrastructure/config/dotenv` is imported first, for its side effects, to load environment config.
- `@infrastructure/runtime/mongoose-boot` is imported for its side effects. It must load before any model, because Mongoose defaults are read when schemas are built.
- `@infrastructure/runtime/database` provides `startJob` (connects) and `stopDatabase` (cleanup).
- `../services` (`index.ts`) provides `accessService.bootstrapAccess`, which does the actual tenant upsert.
- `@infrastructure/adapters/logger` provides `logger`, used to record the resulting site id.
- `scripts/run-script.ts` provides `runScript`, which wraps execution and reports failure via `process.exitCode` instead of rejecting.

## Notes
- Import order matters: `dotenv` and `mongoose-boot` must come before anything that loads models.
- The `undefined` first argument to `runScript` means this is not a `docker/crontab` job.
- Preset roles need no bootstrap step. They are read at import from `shared/rules/authorization-roles.generated.yaml` and are never stored in the database.
- The `no-floating-promises` ESLint rule is disabled on the final line because `runScript` never rejects.
- See `docs/reference/ops.md#the-compose-stack` for the compose context.
