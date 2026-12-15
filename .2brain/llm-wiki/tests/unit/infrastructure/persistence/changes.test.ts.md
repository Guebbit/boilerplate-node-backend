---
source: tests/unit/infrastructure/persistence/changes.test.ts
source_sha256: 386025b6459ad9e81ca655484260c4243c95bdfde3328a004239af46748b73bd
context_sha256: 8112a616f98be0871686d9846c5e49813740f7da8da2a7695d788e6834b8312f
generated_at: 2026-12-14T13:55:32.964442+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/changes.test.ts

## Purpose
Unit tests for the helpers `clearedOrValue` and `setAndUnset` from `@infrastructure/persistence/changes`. The file pins down how a change-set's `null` becomes an `$unset` on save, and how a change object is turned into a Mongo-style update document.

## Key elements
- **`clearedOrValue` tests**
  - `null` becomes `undefined`, so the value is unset on save.
  - Every other value is returned unchanged. The tests cover `'x'`, `0` and `false`.
- **`setAndUnset` tests**
  - A defined value goes under `$set`. An `undefined` value goes under `$unset` as `{ key: 1 }`.
  - Falsy values (`0`, `false`, `''`) and `null` stay on the `$set` side. Only `undefined` clears.
  - An empty half is left out of the result: `{ a: undefined }` gives only `$unset`, and `{}` gives `{}`. The test comment says Mongo would refuse an empty half.

## Relationships
- Imports `clearedOrValue` and `setAndUnset` from `src/infrastructure/persistence/changes.ts` (via the `@infrastructure` alias). That module is the only code under test.
- The header comment says every module's `update()` depends on `clearedOrValue` to turn `null` into `$unset`. The callers themselves are not part of this file.

## Notes
- The two helpers work as a pair. `null` is not treated as "clear" by `setAndUnset`, so `clearedOrValue` has to convert it to `undefined` first.
