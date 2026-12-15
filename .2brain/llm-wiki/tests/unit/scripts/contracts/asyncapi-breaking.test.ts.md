---
source: tests/unit/scripts/contracts/asyncapi-breaking.test.ts
source_sha256: ca953a0fcc363ba49e457444db75927aa3da4685793e793e87cd3d598318becd
context_sha256: 5eff728770f70e1f286ff753033767ef67cd312deedc9c59d28b4ada5b9d573d
generated_at: 2026-12-14T14:05:36.072254+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/asyncapi-breaking.test.ts

## Purpose
Unit tests for `breakingChanges`, the function that compares two AsyncAPI 3 documents and reports breaking changes. The tests pin down that version edits are never treated as breaking, that real removals are still reported, and that acknowledged breaks can be excluded.

## Key elements
- `document(version, channels?)` — local helper that builds a minimal AsyncAPI `3.0.0` document with `info.title` "Events", the given `info.version`, and `channels` (defaulting to a single `order.created` channel).
- `describe('breakingChanges')` — five cases:
  - Changing `info.version` (`0.1.0` → `0.2.0`) yields `[]`.
  - Moving the version backwards (`2.0.0` → `0.1.0`) also yields `[]`.
  - Removing the `order.created` channel (replaced by `order.shipped`) is reported, with `/channels/order.created` among the result paths.
  - Removing the channel while also bumping the version still reports exactly `['/channels/order.created']`.
  - With a third argument of acknowledged entries (`{ path, reason }`), the acknowledged pointer `/channels/order.created` is omitted, while the unacknowledged `/channels/order.paid` removal is still reported.

## Relationships
- Imports `breakingChanges` from `scripts/contracts/asyncapi-breaking.ts`, the only code under test. Each change it returns has a `path` (a JSON-pointer-style string).
- `tests/support/erasure-sweep.ts` is a graph neighbor, but this file does not use it.

## Notes
- Acknowledgement matches the exact pointer only. Acknowledging `/channels/order.created` does not suppress other removals.
- Assertions mostly compare the list of `path` values, not the full change objects.
