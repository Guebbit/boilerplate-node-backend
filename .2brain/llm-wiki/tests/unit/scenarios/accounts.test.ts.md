---
source: tests/unit/scenarios/accounts.test.ts
source_sha256: 9aaeba8cb74c0970586e0156cf543726e2746db05bd2706ad5e12a86ba5ad52e
context_sha256: 1019f766a9d2a095beec9260ca9c108b95a66acb185922dd29674b3c58110352
generated_at: 2026-12-14T14:02:22.974944+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/accounts.test.ts

## Purpose
Unit tests for `scenarios/accounts.ts`, which defines the named demo identities (admin, user, staff, personas) and the env vars that override their seeded passwords. The tests check that the seeded passwords satisfy the signup password policy, that env overrides work per account, and that `seedCredentials` publishes what each account was actually seeded with.

## Key elements
- `satisfiesPolicy(password)`: helper that checks a password against `SignupBody.shape.password` from `@api/schemas.zod`.
- `reloadWith(admin, user)`: helper that sets `NODE_SEED_ADMIN_PASSWORD` and `NODE_SEED_USER_PASSWORD` via `setEnvironment`, calls `jest.resetModules()`, and re-imports `@scenarios/accounts` so the module-scope constants are re-evaluated.
- `afterEach`: resets the module registry after every test.
- `describe('the demo identities')`: admin and user have different login emails.
- `describe('the seeded passwords')`:
  - The fallbacks pass the password policy.
  - With neither env var set, the fallbacks are non-empty and valid.
  - Each password comes from its own env var.
  - Overriding one account leaves the other on its fallback.
- `describe('seedCredentials')`:
  - `admin` and `user` match their seeded email, password and (for admin) TOTP secret. The expected emails are `root@root.it` and `customer@example.com`.
  - The personas `unverified`, `twoFactor`, `pendingEmail` and `banned` are present, and their passwords pass the policy.
  - The staff accounts `manager`, `support` and `operator` have policy-valid passwords, and the operator email is `operator@example.com`.
  - Every staff login (`admin`, `editor`, `moderator`, `manager`, `support`, `operator`) carries `SEED_STAFF_TOTP_SECRET`, and `user` has no `totpSecret`.
  - `twoFactor.backupCodes` equals `SEED_TWO_FACTOR_BACKUP_CODES`.
  - All emails are unique.
  - The reloaded module carries the overridden passwords, not the fallbacks.

## Relationships
- `scenarios/accounts.ts`: the module under test. It supplies `SEED_ADMIN_PASSWORD`, `SEED_USER_PASSWORD`, `SEED_TWO_FACTOR_BACKUP_CODES`, `SEED_STAFF_TOTP_SECRET` and `seedCredentials`. It is imported statically for most cases and dynamically for env-override cases.
- `tests/support/environment.ts`: provides `setEnvironment`, which the file imports as `@tests/environment` and uses to set or unset the password env vars before a reload.

## Notes
- The file starts with a `// requires-module: account` marker.
- The env overrides are read at module scope. Tests that exercise them must reload the module, because mutating the env after import has no effect on the already-evaluated constants.
- The policy checks matter because the demo profile creates these accounts through the signup schema (`SignupBody` from `@api/schemas.zod`). A fallback password the policy rejects would leave `npm run demo` without the accounts the frontend e2e suite logs in as.
- `seedCredentials` is published at `GET /__test/scenario`, and the paired frontend e2e logs in with it. The tests keep it consistent with the seeded values.
