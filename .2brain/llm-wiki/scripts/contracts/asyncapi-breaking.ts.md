---
source: scripts/contracts/asyncapi-breaking.ts
source_sha256: 72012533a7bee77c3e87ce9582d60c69e423fd83b1b2fb93fd5232a6ff5a878c
context_sha256: 1c021c2bad8c9d02d6e88e950d46d7ba6b8b009829a370cc01da018938278f52
generated_at: 2026-12-24T23:29:56.476128+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/asyncapi-breaking.ts

## Purpose
Holds the classification half of the AsyncAPI breaking-change gate. It compares two dereferenced AsyncAPI documents using `@asyncapi/diff` and returns only the changes a subscriber would feel. It is kept separate from `check-asyncapi-breaking.ts` so tests can import it without triggering the CLI's top-level git and process-exit flow.

## Key elements
- `breakingChanges(before, after, acknowledged = ACKNOWLEDGED_BREAKS)`: runs `diff` with the local `OVERRIDES`, takes `.breaking()`, and drops any item whose `path` exactly matches an acknowledged break. It returns `DiffOutputItem[]`, which is empty when nothing breaks.
- `AcknowledgedBreak` (exported interface): `{ path, reason }`. `path` is the JSON pointer the diff reports, such as `/channels/order.shipped`. `reason` is a one-line statement of what replaced the removed item.
- `ACKNOWLEDGED_BREAKS` (private, currently empty): the maintainers' list of breaks that were decided on deliberately.
- `OVERRIDES` (private): marks `/info/version` add, remove and edit as `non-breaking`. The built-in standard treats a version edit as breaking, which would make every version bump fail the gate.

## Relationships
- `check-asyncapi-breaking.ts` is the CLI that this module was split from. Its git and exit logic stays there, and the classification lives here.
- `tests/unit/scripts/contracts/asyncapi-breaking.test.ts` imports `breakingChanges` directly. It can pass its own `acknowledged` list instead of the default.

## Notes
- Acknowledgements match the exact JSON pointer only. Child paths are not silenced.
- Delete an acknowledged entry once the change has reached `origin/main`, because the gate compares against that branch anyway.
- The `@asyncapi/diff` option is `override` (singular). Its README says `overrides`, but the code reads `override`.
- `.breaking()` is typed as a union of output formats. The code checks `Array.isArray` and returns `[]` if the result is not an array. The default JSON output is an array.
