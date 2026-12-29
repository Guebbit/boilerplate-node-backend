---
source: src/modules/users/authenticatable.ts
source_sha256: 0b0bcb10918e8c25486b9cbe7fae70ac758ece0bc5adaff3b8b1b9b01a8ae4be
context_sha256: 02fbb6b2dad926e10553a7879768cce7942b4ccd6106f5b756add17fce176a28
generated_at: 2026-12-29T06:34:30.897380+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/authenticatable.ts

## Purpose
Defines, in one place, the rule for "may this account authenticate?" It provides both a Mongo filter (for lookups) and an equivalent predicate (for documents already loaded). The two give the same answer for every account state, so a path that queries and a path that checks cannot disagree about banned or soft-deleted accounts.

## Key elements
- `AUTHENTICATABLE_FILTER`: a Mongo clause, `{ active: { $ne: false }, deletedAt: null }`, declared `as const`. It uses `$ne: false` so a document with no `active` field still counts as enabled. `deletedAt: null` matches both a missing and a null field.
- `isAuthenticatable(user)`: the predicate twin of the filter. It takes a `Pick<UserDocument, 'active' | 'deletedAt'>` and returns `true` when `active !== false` and `deletedAt` is falsy.
- `isRestorable(user, now = new Date())`: reports whether an account locked by its owner's own deletion can still be restored. It takes a `Pick<UserDocument, 'active' | 'deletedBy' | 'purgeAt'>`. It returns `true` only when the account is not banned (`active !== false`), `deletedBy === 'owner'`, and `purgeAt` is set and later than `now`.

## Relationships
- Imports only the `UserDocument` type from `src/modules/users/model.ts`.
- The graph neighbors are the login-adjacent code that would use this rule: the account controllers and services (login, 2FA login, OAuth callback and service, deletion sign-in, email-change undo), the personal-tokens service, and the users repository and services index. The file itself shows none of these call sites.
- Covered by `src/modules/users/tests/integration/authenticatable.test.ts` and `scheduled-deletion.test.ts`, which sit alongside it as neighbors.

## Notes
- Keep the filter and the predicate in sync. Their agreement is the purpose of the file.
- A banned account (`active === false`) is never restorable, whatever deletion it scheduled.
- An account past `purgeAt` is not restorable. Per the source comments, it waits only for the purge job.
- `isRestorable` takes `now` as a parameter, which makes it testable at a fixed time.
