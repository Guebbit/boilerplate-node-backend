---
source: scripts/contracts/asyncapi-breaking.ts
generated_at: 2026-12-14T07:08:00.560419+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/asyncapi-breaking.ts

## Purpose
Holds the classification half of the AsyncAPI breaking-change check: given two dereferenced AsyncAPI documents, it returns the changes a subscriber would feel, minus breaks the maintainers have explicitly acknowledged. It is split from `check-asyncapi-breaking.ts` so tests can import it without triggering the CLI's top-level git and process-exit flow.

## Key elements
- `breakingChanges(before, after, acknowledged = ACKNOWLEDGED_BREAKS): DiffOutputItem[]` — the sole function export. Runs `@asyncapi/diff`'s `diff` with the local overrides, calls `.breaking()`, and filters out any item whose `path` exactly matches an acknowledged entry. It returns `[]` when there are no breaks.
- `AcknowledgedBreak` (interface) — `{ path, reason }`. `path` is the JSON pointer the diff reports (e.g. `/channels/order.shipped`). `reason` is a one-line statement of what replaced the old shape and what subscribers do about it.
- `ACKNOWLEDGED_BREAKS` (module-private) — the maintainers' list. It currently holds the US-spelling renames `/operations/webhookOrderCancelled` and `/channels/order.cancelled`.
- `OVERRIDES` (module-private) — overrides to the diff standard. It marks add, remove and edit of `/info/version` as `non-breaking`, so a version bump does not fail its own gate.

## Relationships
- `scripts/contracts/check-asyncapi-breaking.ts` is the CLI that this file was split from. This file provides the classification step, and the CLI keeps the git and process-exit handling. The comments say this directly, but the CLI's contents are not shown here.
- `tests/unit/scripts/contracts/asyncapi-breaking.test.ts` reaches `breakingChanges` directly. The optional `acknowledged` parameter exists so a test can pass its own list instead of the maintainers' one.

## Notes
- Acknowledgement matches the **exact** JSON pointer only. It is not a prefix match, so child paths are not silenced.
- Entries should be deleted once the change has reached `origin/main`, because the gate compares against that anyway.
- The `@asyncapi/diff` option is `override` (singular). The README says `overrides`, but the code reads `override`.
- `.breaking()` is typed as a union of output formats. The code treats a non-array result as "no breaking changes", relying on the JSON default being an array.
- Inputs are expected to be dereferenced AsyncAPI documents, as a parsed document's JSON output (the doc comments describe them as `parsed.json()`).
