---
source: src/modules/account/tests/unit/session-listing.test.ts
source_sha256: 2d3653a419b151c1bc9548799ff84cff0a44447a7fc54182572c6b743cb3514a
context_sha256: 3ccf95da11e5f4b2f8dcc35e422be8249b592c0adb34fc4cf8c556d72c321901
generated_at: 2026-12-14T11:41:00.021978+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/session-listing.test.ts

## Purpose
Unit tests for the session list published by `src/modules/account/session/listing.ts`. They check that the list has one entry per sign-in however many rows a rotation race left, that the caller's own session is marked, and that optional fields are left out rather than invented. The session store is replaced with a mock. What `listLive` actually selects is covered by the integration suite, not this file.

## Key elements
- **Module mocks**: `jest.mock` replaces three things while keeping the real module's other exports.
  - `sessionRepository.listLive` in `@modules/account/repository`.
  - `accountUserService.findAuthenticatableById` in `@modules/users/friends/account`.
  - `accessService.rolesOf` in `@modules/access`. It defaults to `{ tenant: null, platform: null }`.
- **`USER_ID`**: the account every case lists.
- **`row(familyId, overrides)`**: builds a live `SessionRow` with a fresh `_id`, `mode: 'jwt'`, a random `tokenHash`, and fixed `startedAt` and `expiresAt` dates (2026-10-01 and 2026-10-08). A family's newer row is the one with the later `_id`.
- **`listLive` and `findAuthenticatableById`**: typed handles to the mocks, obtained with `asStub`.
- **`beforeEach`**: calls `jest.resetAllMocks()`, then restores the default roles and resolves the account as `{ id: USER_ID }`.
- **Test groups**:
  - `newestPerFamily` keeps the later-written row per family whatever the input order. It keeps every family in the order given.
  - `listSessions` publishes `id` (the family id), `createdAt`, `expiration` and `current`. It marks the caller's session current by hashing the supplied token. The mark also holds when the caller holds an older row of a family, inside the grace window. Nothing is marked current when no credential is passed. `lastUsedAt` and `device` appear only when the row has them.
  - `listSessions and the account epoch` drops rows whose `authTime` predates the user's `tokensValidAfter`. It keeps rows with no stored `authTime`.
  - `listSessions and the staff idle timeout` hides a stale session (24h since last use) when `rolesOf` returns a tenant role (`editor`). It keeps the same session for a customer with no roles.

## Relationships
- Tests `listSessions` and `newestPerFamily` from `src/modules/account/session/listing.ts`.
- Mocks `sessionRepository` in `src/modules/account/repository.ts` and uses its `SessionRow` type.
- Mocks `accountUserService` from `src/modules/users/friends/account.ts`.
- Mocks `accessService` from `src/modules/access/index.ts`. The `src/modules/access/services/index.ts` neighbor is not referenced directly.
- Uses `hashToken` from `src/infrastructure/security/hash-token.ts` to build row hashes that match the plaintext tokens passed to `listSessions`.
- Uses `asStub` from `tests/support/stub.ts` to type the mocks and rows.

## Notes
- Each mock is declared with `jest.requireActual` and a spread, so only the single method is replaced.
- The `jest.mock` calls come before the imports of the code under test.
- The ban comment in the epoch test explains the case: a ban moves the epoch without deleting any rows.
