---
source: tests/cross-cutting/permission-conditions-stay-null-free.test.ts
source_sha256: 3c63fc53eaf52e99c71a8f05e71ec25dfc8f2e94daf860a7c9936f7470dda9aa
context_sha256: 2289283f1a79b8ec52986deae1396bb8617ac6445ecf3f24171cfcb88db07981
generated_at: 2026-12-14T08:31:06.598993+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/permission-conditions-stay-null-free.test.ts

## Purpose
A Jest-style guard test over every permission rule's `conditions`. Session answers carry those conditions to the client, and the never-null response check exempts exactly one null there: `deletedAt: null`. Any other null, or an `$exists`-style operator, in a rule's conditions would reach the wire, so this test fails first.

## Key elements
- `entriesDeep(value, path?)`: recursively flattens a condition object into `[dottedPath, value]` pairs, including nested keys. Non-objects and `null` yield an empty list.
- `conditions` (inside the `describe`): all `PERMISSION_RULES` flattened into `{ id, path, value }` records, with `id` being the rule's id.
- Test "has conditions to judge": a canary asserting that at least one condition entry exists, so the other tests can't pass vacuously.
- Test "holds a null only as the top-level deletedAt": fails for any entry whose value is `null` and whose path isn't exactly `deletedAt`.
- Test "uses no $exists-style operator": fails for any path that is, or ends with a segment equal to, `$exists` (regex `(?:^|\.)\$exists$`).

## Relationships
- Imports `PERMISSION_RULES` from `@kernel/permissions` (`src/kernel/permissions.ts`) and reads each rule's `id` and `conditions`. This is the only dependency. The test only reads the data and changes nothing.

## Notes
- Failures print the offending `{ id, path, value }` entries, because the assertion compares against an empty `stray` array. This identifies which rule is at fault.
- Only `$exists` is checked by name. Other operators are not covered by the test.
- Arrays are traversed too, since `Object.entries` works on them, so array indices appear in the paths.
- A nested `deletedAt: null`, such as `foo.deletedAt`, is not exempt. Only the exact top-level path passes.
