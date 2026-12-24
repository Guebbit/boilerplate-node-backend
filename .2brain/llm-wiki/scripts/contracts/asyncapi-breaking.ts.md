---
source: scripts/contracts/asyncapi-breaking.ts
source_sha256: 72012533a7bee77c3e87ce9582d60c69e423fd83b1b2fb93fd5232a6ff5a878c
context_sha256: 1c021c2bad8c9d02d6e88e950d46d7ba6b8b009829a370cc01da018938278f52
generated_at: 2026-12-24T23:19:44.356140+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/asyncapi-breaking.ts

## Purpose
Holds the classification half of the AsyncAPI breaking-change check. It compares two dereferenced AsyncAPI documents with `@asyncapi/diff` and returns the changes a subscriber would feel. It is separate from `check-asyncapi-breaking.ts` so tests can import it without triggering the CLI's top-level git and process-exit flow.

## Key elements
- `breakingChanges(before, after, acknowledged = ACKNOWLEDGED_BREAKS)`: runs `diff(before, after, { override: OVERRIDES }).breaking()`. It then removes any item whose `path` exactly matches an acknowledged entry. It returns `DiffOutputItem[]`, which is empty when nothing breaks.
- `AcknowledgedBreak` (exported interface): `{ path, reason }`. `path` is the JSON pointer the diff reports, for example `/channels/order.shipped`. `reason` is a one-line statement of what replaced the removed or changed item.
- `ACKNOWLEDGED_BREAKS` (private): the maintainers' list of breaks that were decided on deliberately. It is currently an empty array.
- `OVERRIDES` (private): overrides to the diff library's standard. It makes add, remove and edit of `/info/version` all `non-breaking`, so a version bump doesn't fail its own gate.

## Relationships
- `check-asyncapi-breaking.ts` is the CLI that uses this module for classification. This file avoids git and process-exit side effects so that script can own them.
- `tests/unit/scripts/contracts/asyncapi-breaking.test.ts` imports `breakingChanges` directly. The `acknowledged` parameter exists so a test can pass its own list instead of the maintainers'.

## Notes
- The diff library's option is `override` (singular). Its README says `overrides`, but the code reads `override`.
- `.breaking()` is typed as a union of output formats. The code treats the result as an array only if `Array.isArray` is true, and otherwise returns an empty list.
- An acknowledgement silences only the exact pointer. Prefix and parent paths are not matched.
- Remove an acknowledgement once the change reaches `origin/main`, because the gate compares against that branch anyway.
