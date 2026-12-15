---
source: src/modules/users/authenticatable.ts
source_sha256: 0b0bcb10918e8c25486b9cbe7fae70ac758ece0bc5adaff3b8b1b9b01a8ae4be
context_sha256: 23abd594f8e01f98ef7753d79d68c6fee4d7c595f29567cc7531dd41cd8303ee
generated_at: 2026-12-14T12:15:47.458486+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/authenticatable.ts

## Purpose
Defines the single rule for "may this account authenticate?" in two equivalent forms: a Mongo filter for database lookups and a predicate for a user document already loaded. Keeping both in one place means query-based and check-based code paths cannot disagree about banned or soft-deleted accounts.

## Key elements
- `AUTHENTICATABLE_FILTER` — `{ active: { $ne: false }, deletedAt: null }` (`as const`). Used in login-adjacent lookups. It uses `$ne: false` so a document with no `active` field counts as enabled. It spells out `deletedAt: null`, which matches both a missing and a null field, instead of relying on `undefined`.
- `isAuthenticatable(user)` — the predicate version of the filter, for accounts loaded without it. It returns `user.active !== false && !user.deletedAt`. It takes `Pick<UserDocument, 'active' | 'deletedAt'>`.
- `isRestorable(user, now = new Date())` — whether an account locked by its owner's own deletion can still be restored. It requires `active !== false`, `deletedBy === 'owner'`, and a `purgeAt` later than `now`. Banned accounts and accounts past `purgeAt` are not restorable.

## Relationships
- `src/modules/users/model.ts` — imports only the `UserDocument` type, to type the predicates' inputs.
- The controllers (`get-oauth-callback`, `post-login`, `post-login-2fa`) and the services (`login`, `oauth`, `deletion-sign-in`) in `src/modules/account` are neighbors in the dependency graph, so they are likely consumers of the filter and predicates. The file itself only says they are for login-adjacent lookups and for refresh, mint, and OAuth-by-address checks.
- `src/modules/users/repository.ts` and `src/modules/users/services/index.ts` are also graph neighbors. The file does not show how they use it.
- Tests: `src/modules/users/tests/integration/authenticatable.test.ts` and `src/modules/users/tests/integration/scheduled-deletion.test.ts`.

## Notes
- `AUTHENTICATABLE_FILTER` and `isAuthenticatable` must stay in sync, because they are meant to answer identically for every account state.
- `isRestorable` does not check `deletedAt`. It relies on `deletedBy`, `purgeAt`, and `active`.
- `isRestorable` is a separate check from `isAuthenticatable`. A restorable account is, by definition, one that is currently locked out.
