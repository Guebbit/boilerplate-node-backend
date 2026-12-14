---
source: tests/unit/infrastructure/persistence/changes.test.ts
source_sha256: 386025b6459ad9e81ca655484260c4243c95bdfde3328a004239af46748b73bd
context_sha256: 8112a616f98be0871686d9846c5e49813740f7da8da2a7695d788e6834b8312f
generated_at: 2026-12-14T09:11:50.451082+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/changes.test.ts

## Purpose
Unit tests for the helpers in `@infrastructure/persistence/changes`. They pin down how a change-set's `null` becomes a Mongo `$unset` on save, and how a change object is split into `$set` / `$unset` update operators.

## Key elements
- **`clearedOrValue` tests**
  - `null` becomes `undefined`, which is what triggers `$unset` on save.
  - Any other value is returned unchanged, including falsy ones (`'x'`, `0`, `false`).
- **`setAndUnset` tests**
  - A defined value goes into `$set`. An `undefined` value goes into `$unset` as `{ key: 1 }`.
  - Falsy values (`0`, `false`, `''`) and `null` stay on the `$set` side. Only `undefined` clears.
  - An empty half is omitted from the result, because Mongo refuses an empty operator. `{ a: undefined }` gives only `$unset`, and `{}` gives `{}`.

## Relationships
- Imports `clearedOrValue` and `setAndUnset` from `src/infrastructure/persistence/changes.ts`, which is the only module under test.
- The file's header comment says every module's `update()` relies on `clearedOrValue` to map a change-set's `null` to `$unset`.

## Notes
- Clearing is a two-step convention. `clearedOrValue` turns `null` into `undefined`. `setAndUnset` then treats only `undefined` as an unset. A raw `null` passed straight to `setAndUnset` is kept in `$set`.
