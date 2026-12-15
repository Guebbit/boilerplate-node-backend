---
source: tests/replicas/support/grant-role.ts
source_sha256: d9ff40eb33ea0f56080547313179c15c813634ce91e7b7ea95421e0246b097d3
context_sha256: 64e974773ea8ee152ba82dc0eb3a11d96ede89e3e8a80c42174aaa64a8ed3ff1
generated_at: 2026-12-14T13:20:45.713247+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/grant-role.ts

## Purpose
A standalone script for the multi-copy (replicas) test suite. It gives one existing account a staff role and marks its authenticator as enabled, because a staff role is withheld without one. It then exits. The sign-up route only creates customers, so tests that need a role the shop doesn't hand out use this script to write to the stores directly. It plays the part of an operator's seed against the test copies.

## Key elements
- **Command line:** `node --import tsx <this file> <userId> <role> [platform]`. It reads `userId`, `role` and the optional `platform` from `process.argv.slice(2)`. It must run with the copies' environment.
- **Top-level `runScript(...)` call:** this is the whole program. It runs three steps in order:
  1. `startJob()` connects the database.
  2. It seeds a membership. With `platform` as the third argument, the call is `seedMembership(userId, null, 'platform', role)`, a tenant-less operator-side role. Otherwise it is `seedMembership(userId, DEPLOYMENT_TENANT_ID, 'tenant', role)`, a site role.
  3. `userRepository.updateMany({ _id: userId }, { $set: { authenticatorEnabledAt: new Date() } })` marks the authenticator as armed.
- **Cleanup:** the third argument to `runScript` is `() => stopDatabase()`.

## Relationships
- `scripts/run-script.ts`: `runScript` wraps the job and its cleanup. Per the inline ESLint comment, it never rejects.
- `src/infrastructure/config/dotenv.ts`: imported first, for its side effect of loading environment config.
- `src/infrastructure/runtime/mongoose-boot.ts`: imported for its side effect. It must load before any model, because Mongoose defaults are read when a schema is built.
- `src/infrastructure/runtime/database.ts`: provides `startJob` and `stopDatabase`.
- `src/kernel/access/tenant.ts`: provides `DEPLOYMENT_TENANT_ID`, the tenant used for site-scoped roles.
- `src/modules/access/tests/factories.ts`: provides `seedMembership`.
- `src/modules/users/tests/factories.ts`: provides `userRepository`, used to set `authenticatorEnabledAt`.
- `src/modules/users/repository.ts` is a graph neighbor, but this file doesn't import it directly. It comes in through the users test factories.

## Notes
- Import order matters. `dotenv` and `mongoose-boot` are imported before anything that loads models.
- There is no argument validation. Any value other than the literal `platform` as the third argument gives a tenant-scoped role.
- The authenticator update runs for both scopes, and it runs after the membership is seeded.
