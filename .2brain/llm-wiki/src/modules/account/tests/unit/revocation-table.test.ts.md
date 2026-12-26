---
source: src/modules/account/tests/unit/revocation-table.test.ts
source_sha256: 2185831b73d21be33008a68a9a2b88a2b91db9f0c6e2f806a154318982f1564d
context_sha256: ac75aea49d857e6de104652628d497ec6bae64ccbc5945a6dec77a8cbcd32a4d
generated_at: 2026-12-25T00:13:31.985805+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/revocation-table.test.ts

## Purpose
Unit tests that pin cross-cutting invariants of the `REVOCATION` table. Each cause's own behavior is tested elsewhere. These tests catch changes to the table that would break a rule spanning several causes without failing any single cause's test.

## Key elements
- `CAUSES`: every key of `REVOCATION`, cast to `RevocationCause[]`. All tests filter this list.
- **Announce set**: `announces` is true for exactly `email-change-undo`, `logout-all`, `password-change` and `password-reset`. The test title ties this to causes that also revoke the person's personal tokens (and their keys, except on a password change).
- **Pending purge set**: the `pending` flag is true for exactly `deactivation`, `deletion-scheduled`, `email-change-undo`, `password-change` and `password-reset`. These purge pending one-time links and challenges.
- **Keeper epoch rule**: every cause with `callerKeeps` has `epoch === 'with-write'`. The caller's own session rides the epoch in its own write.
- **Keeper announce rule**: among `callerKeeps` causes, only `password-change` has `announce` set. Its caller proved the old password.
- **Mode restriction**: only `refresh-reuse` has `modes === 'jwt'`.

## Relationships
Imports `REVOCATION`, `announces` and the `RevocationCause` type from `src/modules/account/domain/revocation.ts`. The tests use that module's data and predicate and do not mock anything.

## Notes
- The expected lists are hard-coded and sorted with `toSorted()`. Adding a cause, or changing a flag on one, fails these tests until the lists are updated. That is intentional.
- The keeper tests compare against `[]` or an exact list, so a failure prints the offending causes.
