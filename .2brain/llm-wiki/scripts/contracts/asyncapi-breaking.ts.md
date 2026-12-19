---
source: scripts/contracts/asyncapi-breaking.ts
source_sha256: ea41d5d3e05063ad9212840dbd8ed73684b4b46f0fb43321bfcce5ad8aee3e95
context_sha256: 1c021c2bad8c9d02d6e88e950d46d7ba6b8b009829a370cc01da018938278f52
generated_at: 2026-12-19T04:26:31.939662+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/asyncapi-breaking.ts

## Purpose
Holds the classification half of the AsyncAPI breaking-change gate. It compares two dereferenced AsyncAPI documents with `@asyncapi/diff` and returns the changes a subscriber would feel. It is separate from `check-asyncapi-breaking.ts` so tests can import it without running the CLI's top-level git and process-exit flow.

## Key elements
- `breakingChanges(before, after, acknowledged = ACKNOWLEDGED_BREAKS)` is the only function. It takes two dereferenced AsyncAPI documents (the JSON output of a parsed document) and runs `diff(...).breaking()` with the local overrides. If the result isn't an array, it treats it as no breaks. It then drops any item whose `path` exactly matches an acknowledged break. It returns `DiffOutputItem[]`, which is empty when nothing breaks.
- `AcknowledgedBreak` is an exported interface with two fields. `path` is the JSON pointer the diff reports, and `reason` is a one-line explanation of who is affected and what they do.
- `ACKNOWLEDGED_BREAKS` is a private list of breaks the maintainers decided on. It currently holds the US-spelling renames:
  - `/operations/webhookOrderCancelled`
  - `/channels/order.cancelled`
- `OVERRIDES` is a private `OverrideObject` that marks `add`, `remove` and `edit` on `/info/version` as non-breaking. Without it, every version bump would fail its own gate.

## Relationships
- `check-asyncapi-breaking.ts` is the CLI that this file was split out of. It does the git and process-exit work and relies on `breakingChanges` for the classification.
- `tests/unit/scripts/contracts/asyncapi-breaking.test.ts` imports this file directly. The `acknowledged` parameter lets a test supply its own list instead of the maintainers' one.

## Notes
- The diff option is `override` (singular). The upstream README says `overrides`, but the code reads `override`.
- An acknowledgement silences only the exact pointer. It is not a prefix match.
- Per the file's comment, entries should be deleted once the change has reached `origin/main`, because the gate compares against that branch anyway.
- `.breaking()` is typed as a union of output formats. The code relies on the default JSON output being an array and falls back to an empty list otherwise.
