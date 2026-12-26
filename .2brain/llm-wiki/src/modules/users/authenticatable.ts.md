---
source: src/modules/users/authenticatable.ts
source_sha256: 0b0bcb10918e8c25486b9cbe7fae70ac758ece0bc5adaff3b8b1b9b01a8ae4be
context_sha256: 4c5fca25eddd540b4b67bef634ad362c314a995bc19adca42acca2f62730ef69
generated_at: 2026-12-25T00:32:36.192456+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/authenticatable.ts

## Purpose
Defines "may this account authenticate?" as a single specification, expressed two ways: a Mongo filter for queries and a predicate for documents already loaded. Both answer identically for every account state, so query-based and check-based code paths cannot disagree about banned or soft-deleted accounts.

## Key elements
- `AUTHENTICATABLE_FILTER` — `{ active: { $ne: false }, deletedAt: null }` (`as const`). Applied to login-adjacent lookups.
  - Uses `$ne: false` instead of `true`, so a document with no `active` field counts as enabled.
  - `deletedAt: null` is written explicitly. It matches both a missing and a null field, and it avoids relying on a driver default for `undefined`.
- `isAuthenticatable(user)` — the predicate twin of the filter. Returns `user.active !== false && !user.deletedAt`. It is meant for accounts loaded without the filter (a refresh, a mint, an OAuth match by address).
- `isRestorable(user, now = new Date())` — decides whether an account locked by its owner's own deletion can still be restored. It returns true only when:
  - `active !== false` (not banned),
  - `deletedBy === 'owner'`, and
  - `purgeAt` is set and later than `now`.

## Relationships
- Imports the `UserDocument` type from `src/modules/users/model.ts`. The helpers take `Pick`s of its `active`, `deletedAt`, `deletedBy` and `purgeAt` fields.
- The neighbors listed in the graph are the account controllers and services (login, 2FA login, OAuth callback, deletion sign-in), the personal-tokens service, the users repository and the users services index. They are the login-adjacent lookups and checks this file serves. The file's own comments name refresh, mint and OAuth match-by-address as predicate use cases. This page does not say which neighbor uses which export.
- Covered by `src/modules/users/tests/integration/authenticatable.test.ts` and `src/modules/users/tests/integration/scheduled-deletion.test.ts`.

## Notes
- Keep the filter and the predicate in sync. Their agreement is the point of the module.
- `isAuthenticatable` treats any truthy `deletedAt` as deleted. The filter only matches `deletedAt` that is missing or null.
- A banned account is never restorable, even if the owner scheduled its deletion. An account past `purgeAt` is also not restorable and waits only for the purge job.
