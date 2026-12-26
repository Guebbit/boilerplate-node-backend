---
source: src/modules/account/tests/unit/session-listing.test.ts
source_sha256: 64d1deef17aed8b0976e8e44c66e4721b8a3e45f9f050a185af9f39e408c94fa
context_sha256: 3ccf95da11e5f4b2f8dcc35e422be8249b592c0adb34fc4cf8c556d72c321901
generated_at: 2026-12-25T00:14:17.506637+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/session-listing.test.ts

## Purpose
Unit tests for the session list that `listSessions` in `@modules/account/session/listing` publishes. They cover collapsing rows to one entry per sign-in, marking the caller's own session, leaving optional fields out when absent, and filtering by account epoch and staff idle timeout. The session store is replaced with a mock. The file's header says that what `listLive` actually selects is covered by the integration suite.

## Key elements
- **Module mocks**: `jest.mock` replaces three things. Each spreads the real module and overrides one member.
  - `sessionRepository.listLive`
  - `accountUserService.findAuthenticatableById`
  - `accessService.rolesOf`, which defaults to `{ tenant: null, platform: null }`
- **`row(familyId, overrides)`**: builds a live `SessionRow` stub. It has a fresh `_id`, `mode: 'jwt'`, a random `tokenHash`, a start time of 2026-10-01 and an expiry of 2026-10-08. `epoch` is 0. The `_id` decides which row in a family is newer.
- **`listLive` / `findAuthenticatableById`**: mock handles pulled out with `asStub`.
- **`beforeEach`**: calls `jest.resetAllMocks()`, then restores the default roles and a `{ id: USER_ID }` account.
- **`newestPerFamily` tests**: keep the later-written row per family whatever its position in the input, and keep every family in the order given.
- **`listSessions` tests**:
  - Entries carry `id` (the family id), `createdAt`, `expiration` and `current`.
  - `current` is true when the caller's token hash matches a row. It is also true when the caller holds an older row of the same family, which is the rotation grace window. It is false for everything when the caller has no credential.
  - `lastUsedAt` and `device` appear only when the row has them.
- **Account epoch tests**: rows whose `epoch` differs from the user's `tokensValidAfter` are dropped, and so are rows with no epoch.
- **Staff idle timeout test**: a session last used 24 hours ago is hidden when `rolesOf` returns a tenant role (`editor`). It is kept when there are no roles.

## Relationships
- Imports `listSessions` and `newestPerFamily` from `src/modules/account/session/listing.ts`, the code under test.
- Mocks `sessionRepository` in `src/modules/account/repository.ts` and imports the `SessionRow` type from it.
- Mocks `accountUserService` in `src/modules/users/friends/account.ts` and `accessService` in `src/modules/access/index.ts`. The real `accessService` is loaded through the actual module.
- Uses `hashToken` from `src/infrastructure/security/hash-token.ts` to build row hashes. The test passes the raw token (for example `'mine'`) to `listSessions` and expects it to match `hashToken('mine')`.
- Uses `asStub` from `tests/support/stub.ts` to type the mocks and rows.

## Notes
- `jest.requireActual` spreads keep the other exports of each mocked module real.
- Because `resetAllMocks` clears the `rolesOf` default, `beforeEach` re-sets it. Any new test that needs a different role must override it itself.
