---
source: src/infrastructure/persistence/changes.ts
source_sha256: 14e66f31b84e317cdb2e5a5c2a752924feebb757fc1ca997f78f5a3b3692ef6a
context_sha256: 507d6d98e6c288983e094f9a7b590940bc4f336d3a142b24e4595d8a60c02e7b
generated_at: 2026-12-14T10:51:11.099607+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/changes.ts

## Purpose
Helpers for applying an update's change-set to Mongoose documents and Mongo update documents. A `null` in a change-set means "clear this field", and a cleared optional field is stored as an unset path, not a literal `null`. This file converts between those representations.

## Key elements
- **`clearedOrValue(value)`**: returns `value` unchanged, or `undefined` if it was `null` (via `??`). Assigning `undefined` to a path on a hydrated document makes `.save()` emit `$unset` for that path.
- **`SetAndUnset`**: interface with optional `$set` (`Record<string, unknown>`) and optional `$unset` (`Record<string, 1>`). A half with nothing in it is absent.
- **`setAndUnset(changes)`**: takes a map of field path to new value (`undefined` means clear) and splits it. Defined values go to `$set`. `undefined` values go to `$unset` with the placeholder `1`. The result can be spread into an update document.

## Relationships
The neighbor modules are the likely consumers of these helpers. The file itself imports nothing, so these links can't be confirmed from its content.
- `src/modules/locales/repository.ts` and `src/modules/webhooks/repository.ts`: repository-layer neighbors.
- `src/modules/users/services/update.ts` and `src/modules/webhooks/services/subscriptions.ts`: service-layer neighbors that handle updates.
- `tests/unit/infrastructure/persistence/changes.test.ts`: unit tests for this file.

## Notes
- `setAndUnset` omits empty `$set` and `$unset` halves because Mongo rejects an empty operator.
- The two helpers cover different paths. `clearedOrValue` is for assigning to a hydrated document, and `setAndUnset` is for building update operators directly.
- `setAndUnset` treats only `undefined` as "clear". A `null` value would end up in `$set`, so convert nulls with `clearedOrValue` first.
- The module doc links to `docs/understand/request-flow.md#put-replaces-patch-merges` for the PUT vs PATCH semantics.
