---
source: tests/integration/erasure.test.ts
source_sha256: 260d6e78f28231d3840acaabf4d497da5de2114b15d410710dcdde91633da09a
context_sha256: eacee55466497fc3cdf7c8f5dda99b55c4d3ae21e158d2cf057062ec63c8a0d1
generated_at: 2026-12-14T13:08:36.796694+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/erasure.test.ts

## Purpose
End-to-end integration test for account erasure. It seeds an account with data across many modules, schedules and runs a self-deletion purge, then asserts that no database collection still references the account except those the law lets the app keep (`KEPT_BY_LAW`).

## Key elements
- **Setup**: `setupTestDb()` provides the test database. `beforeEach` calls `registerModules` with the account, users, webhooks, locales, notes, access and api-keys modules. `afterEach` calls `resetDomainEvents()`.
- **Single test**: "leaves no collection naming the account, except the ones the law keeps".
- **Seeding**:
  - A verified user with the `support` role, created via `createUser`.
  - A session and a password-reset token, via `plantSession` and `plantToken`.
  - A note, via `createNote`.
  - An API key, via `mint`. It is minted with a caller context built from `DEPLOYMENT_TENANT_ID` and `permissionsOfRole('admin')`.
  - A webhook subscription owned by the user, created with `mintRingSecret().entry`.
  - Two `note` translations: an `en` one that points to the user as staff, and an `it` one with no staff pointer, which only the note id names.
- **Pre-purge check**: `collectionsNaming([userId lowercased, email])` must include `apikeys`, `notes`, `memberships`, `sessions`, `translations`, `verificationtokens` and `webhooksubscriptions`. This shows the seeds landed, so an empty result after the purge is meaningful.
- **Deletion flow**:
  1. `accountService.scheduleAccountDeletion` is called.
  2. `purgeAt` is set to the past with `userRepository.updateMany`.
  3. `accountService.purgeScheduledDeletions()` runs.
- **Assertions**: `purged.purged` is 1 and the user is gone (`findById` returns null). Any collection still naming the user id, email or note id must be in `KEPT_BY_LAW`.

## Relationships
- `@kernel/registry` (`registerModules`) wires up the modules under test. `@kernel/events` (`resetDomainEvents`) cleans up between tests.
- `@kernel/access/tenant` supplies `DEPLOYMENT_TENANT_ID`. `@kernel/permissions` supplies `permissionsOfRole`.
- `@modules/account/services` supplies `accountService`, the code under test. `@modules/account/tests/factories` supplies `plantSession` and `plantToken`.
- `@modules/api-keys/services/api-keys` supplies `mint`.
- `@modules/locales/repository` supplies `translationRepository`, used to seed the two translations.
- `@modules/notes/tests/factories` supplies `createNote`.
- The access, account, api-keys, locales, notes and users module files are registered as modules.
- The test also imports `@modules/webhooks/*`, `@modules/users/tests/factories`, `@tests/erasure-sweep`, `@tests/callers`, `@tests/setup-test-db` and `@types`. These are not in the neighbor list.

## Notes
- The grace period is bypassed by backdating `purgeAt`, not by faking the clock.
- Searches are done on the lowercased user id, the email and the note id. The note id is needed to find the staff-less translation.
- The test checks against the `KEPT_BY_LAW` map, so a new collection that references accounts will fail the test unless it is erased or added to that map.
