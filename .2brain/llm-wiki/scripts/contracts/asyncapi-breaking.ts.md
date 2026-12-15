---
source: scripts/contracts/asyncapi-breaking.ts
source_sha256: ea41d5d3e05063ad9212840dbd8ed73684b4b46f0fb43321bfcce5ad8aee3e95
context_sha256: 1c021c2bad8c9d02d6e88e950d46d7ba6b8b009829a370cc01da018938278f52
generated_at: 2026-12-14T09:57:38.234644+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/asyncapi-breaking.ts

## Purpose
Classifies breaking changes between two dereferenced AsyncAPI documents using `@asyncapi/diff`. It is the classification half of `check-asyncapi-breaking.ts`, split out so tests can import it without triggering the CLI's top-level git and process-exit flow.

## Key elements
- `breakingChanges(before, after, acknowledged?)`: diffs the two documents and returns the breaking `DiffOutputItem[]`, minus any whose `path` exactly matches an acknowledged break. It returns an empty array when there are none. `acknowledged` defaults to `ACKNOWLEDGED_BREAKS`, and a test can pass its own list.
- `AcknowledgedBreak` (exported interface): `{ path, reason }`. `path` is the JSON pointer the diff reports. `reason` is a one-line statement of what replaced it and what a subscriber does.
- `ACKNOWLEDGED_BREAKS` (module-private): the maintainers' list of decided breaks. It currently holds the US-spelling renames `/operations/webhookOrderCancelled` and `/channels/order.cancelled`, which became `webhookOrderCanceled` and `order.canceled`.
- `OVERRIDES` (module-private): overrides to the `@asyncapi/diff` standard. It marks add, remove and edit of `/info/version` as `non-breaking`, so a version bump does not fail its own gate.

## Relationships
- `check-asyncapi-breaking.ts` is the CLI that this file was split from. Per the header comment, it owns the git and process-exit flow, and this file supplies the classification.
- `tests/unit/scripts/contracts/asyncapi-breaking.test.ts` is the unit test. It can import `breakingChanges` directly, and the `acknowledged` parameter lets it inject its own list.

## Notes
- The code passes `override` (singular) to `diff`. A comment in the code says the `@asyncapi/diff` README documents `overrides`, but the code reads `override`.
- `.breaking()` is typed as a union of output formats. The code treats a non-array result as no breaks (it returns `[]`) and casts an array result to `DiffOutputItem[]`.
- Acknowledgement matches the exact pointer only, with no prefix or wildcard matching.
- Per the comment on `ACKNOWLEDGED_BREAKS`, delete an entry once the change has reached `origin/main`, because the gate then compares against it anyway.
