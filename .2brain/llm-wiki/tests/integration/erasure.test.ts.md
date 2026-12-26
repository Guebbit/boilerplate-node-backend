---
source: tests/integration/erasure.test.ts
source_sha256: fe00b981b2d0f84ce700e4e35f87dae99ec1b09753250b1589afb231603989de
context_sha256: e2b74a2c508094a1e254a2e3e4bf670a669ae477ee46ba5b624b2683d1288da9
generated_at: 2026-12-25T00:47:12.543214+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/erasure.test.ts

## Purpose
An integration test for account erasure. It seeds one user with data across many collections, schedules the account's deletion, backdates its purge date, and runs the purge. It then asserts that no collection still names the account (by user id, email, or note id) except those listed in `KEPT_BY_LAW`, the data the app is legally allowed to keep.

## Key elements
- `setupTestDb()`: sets up the test database.
- `beforeEach`: calls `registerModules` with the account, users, webhooks, locales, notes, access, api-keys and personal-tokens modules.
- `afterEach`: calls `resetDomainEvents()`.
- Single test, "leaves no collection naming the account, except the ones the law keeps". It does the following:
  - **Seeds** a verified user with the `support` role. It also creates:
    - a session and a password-reset token (`plantSession`, `plantToken`);
    - a note (`createNote`);
    - an API key (`mint`, called with an admin-permission tenant caller);
    - a personal token (`personalTokenFor`);
    - a webhook subscription owned by the user, with a ring secret from `mintRingSecret`;
    - two note translations. One has the user as the staff pointer. The other, in Italian, has no user pointer, so only the note id names it.
  - **Pre-check**: `collectionsNaming([id.toLowerCase(), email])` must contain `apikeys`, `notes`, `personaltokens`, `memberships`, `sessions`, `translations`, `verificationtokens` and `webhooksubscriptions`. This shows the seeds landed, so an empty result after the purge means the cascade worked.
  - **Act**: `accountService.scheduleAccountDeletion(user, sessionCallerContext)`. It then sets `purgeAt` to one second in the past with `userRepository.updateMany`, and calls `accountService.purgeScheduledDeletions()`.
  - **Assert**: `purged.purged` is 1, the user is gone (`findById` returns null), and every collection still naming the id, email or note id is in `KEPT_BY_LAW`.

## Relationships
- `@kernel/registry` (`registerModules`) and `@kernel/events` (`resetDomainEvents`) handle per-test module wiring and event cleanup.
- `@modules/account/services` (`accountService`) provides the scheduling and purge calls under test. `@modules/account/tests/factories` seeds sessions and tokens.
- `@modules/notes/tests/factories` (`createNote`) creates the note.
- `@modules/locales/repository` is used to write the note's translations.
- `@modules/api-keys/services/api-keys` (`mint`) creates the API key. `@kernel/access/tenant` supplies `DEPLOYMENT_TENANT_ID` for the caller's tenant, and `@kernel/permissions` supplies `permissionsOfRole('admin')` for its permissions.
- The access, account, api-keys, personal-tokens, notes and locales modules are registered so their cascades run during the purge.
- `@tests/erasure-sweep` provides `collectionsNaming` and `KEPT_BY_LAW`. `@tests/callers` provides `sessionCallerContext` and `TEST_TENANT_ID`.

## Notes
- The test depends on the registered modules. If a module that owns user data is not registered in `beforeEach`, its cleanup won't run.
- The purge is triggered by backdating `purgeAt` directly in the database, not by advancing a clock.
- The final sweep also searches by the note's id. This catches data that references only the note, such as the Italian translation.
