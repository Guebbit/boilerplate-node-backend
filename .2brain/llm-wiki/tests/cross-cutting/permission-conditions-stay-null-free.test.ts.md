---
source: tests/cross-cutting/permission-conditions-stay-null-free.test.ts
source_sha256: 3c63fc53eaf52e99c71a8f05e71ec25dfc8f2e94daf860a7c9936f7470dda9aa
context_sha256: 2289283f1a79b8ec52986deae1396bb8617ac6445ecf3f24171cfcb88db07981
generated_at: 2026-12-14T12:58:49.178528+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/permission-conditions-stay-null-free.test.ts

## Purpose
A Jest/Jasmine-style test that guards the `conditions` of every declared permission rule. Session answers carry all rules' conditions, and the never-null response check allows exactly one null there: `deletedAt: null`. This test makes any other null, or any `$exists`-style operator, fail here before it can reach the wire.

## Key elements
- `entriesDeep(value, path)`: recursively flattens a condition object into `[dottedPath, value]` pairs. It includes both intermediate nested objects and leaf values. It returns `[]` for non-objects and for `null`.
- `conditions` (inside the `describe`): built by flattening each rule in `PERMISSION_RULES` into `{ id, path, value }` records.
- Test "has conditions to judge": a canary that asserts at least one condition entry exists, so the other tests can't pass vacuously.
- Test "holds a null only as the top-level deletedAt": asserts that no entry has `value === null` unless its path is exactly `deletedAt`.
- Test "uses no $exists-style operator": asserts that no path is `$exists` or ends in `.$exists`.

## Relationships
- Imports `PERMISSION_RULES` from `@kernel/permissions` (`src/kernel/permissions.ts`). It reads each rule's `id` and `conditions`. It doesn't modify them.

## Notes
- Because `deletedAt` is matched by the exact path, a nested `deletedAt: null` (for example `foo.deletedAt`) is flagged.
- Failures list the offending `{ id, path, value }` entries, so the rule at fault is identifiable.
- The `$exists` check matches only that operator by name. Other operators are not checked.
