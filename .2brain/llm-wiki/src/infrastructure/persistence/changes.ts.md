---
source: src/infrastructure/persistence/changes.ts
source_sha256: 14e66f31b84e317cdb2e5a5c2a752924feebb757fc1ca997f78f5a3b3692ef6a
context_sha256: 5b1e08dcbce6b23a723d078876ee154c34e23cd83d95b96ed9ae5b021d43d059
generated_at: 2026-12-14T07:59:49.318086+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/changes.ts

## Purpose
Helpers for applying an update's change-set to Mongoose documents and Mongo updates. In a change-set, `null` means "clear this field", and a cleared optional field is stored as an unset path, not a literal `null`. These helpers translate between those representations. The module links to `docs/understand/request-flow.md#put-replaces-patch-merges`.

## Key elements
- `clearedOrValue(value)`: returns `value` unchanged, or `undefined` if it was `null` (via `??`). Assigning `undefined` to a path on a hydrated document makes `.save()` emit `$unset` for it.
- `SetAndUnset` (interface): the shape of one Mongo update, with optional `$set` (`Record<string, unknown>`) and `$unset` (`Record<string, 1>`).
- `setAndUnset(changes)`: splits a path → value map into `$set` (values that are not `undefined`) and `$unset` (values that are `undefined`, mapped to `1`). It omits whichever half is empty, so the result can be spread into an update document.

## Relationships
- `tests/unit/infrastructure/persistence/changes.test.ts` is the unit test for this module.

## Notes
- `clearedOrValue` only converts `null`. Other falsy values such as `0`, `""` and `false` pass through unchanged.
- `setAndUnset` treats only `undefined` as "clear". A `null` value would end up in `$set`, so callers should normalise with `clearedOrValue` first if they want clearing semantics.
- Empty halves are omitted because Mongo rejects an empty `$set` or `$unset`. If every input is empty, `setAndUnset` returns `{}`.
