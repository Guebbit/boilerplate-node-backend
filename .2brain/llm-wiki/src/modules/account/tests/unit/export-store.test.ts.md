---
source: src/modules/account/tests/unit/export-store.test.ts
source_sha256: 75b3baf46bd3caf6cca8e4facf48acbadbd60d4fa694f0b7f6c934ad6acbd8e5
context_sha256: fe973fa96377fe3cc3d7ac90e7dc91b576d1420fa4a5fe04a609dc4822aa6a07
generated_at: 2026-12-14T11:39:31.130582+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/export-store.test.ts

## Purpose
Unit tests for the account export store (`services/export-store`): a private directory of built exports, written and read as streams. The tests check what is observable on disk. They cover name validation, atomic builds, and age-based reaping.

## Key elements
- **`beforeEach` / `afterEach`**: Create a fresh temp directory (`mkdtemp`) as `root` and point `NODE_ACCOUNT_EXPORT_STORE_PATH` at it via `setEnvironment`. Remove the directory after each case.
- **`readBack(name)`**: Helper that opens an export and returns its text, or `undefined` if none is stored.
- **`age(name, days)`**: Helper that backdates a file's mtime with `utimes`.
- **`writeExport and openExport`** cases:
  - Appended chunks round-trip in order.
  - A never-stored name opens as `undefined`.
  - The directory is created on first write.
  - A build that fails part-way leaves no file and rethrows the original error.
  - A reader sees nothing until the build finishes.
  - Invalid names are refused (see Notes).
- **`removeExport`** cases: Returns `true` when it deletes a stored export. Returns `false` when the export is already gone.
- **`reapExports`** cases:
  - With a 7-day window, it deletes a file aged 8 days and keeps one aged 6 days, judged by modification time. The result is `{ checked: 2, reaped: 1 }`.
  - On a store directory that was never created, it returns `{ checked: 0, reaped: 0 }`.

## Relationships
- Imports `openExport`, `reapExports`, `removeExport` and `writeExport` from `src/modules/account/services/export-store.ts`, the module under test.
- Imports `setEnvironment` from `@tests/environment` (`tests/support/environment.ts`) to redirect the store path to the temp directory.

## Notes
- The rejected test names are path-traversal and malformed strings, a name with a slash in it, a name with a non-`.json` extension, the empty string, a 90-character name plus a `.json` suffix, and a percent-encoded traversal name. For each, `openExport` resolves `undefined`, `writeExport` rejects with a message containing "Not a storable", and `removeExport` resolves `false`. Nothing is written to the directory.
- The atomicity tests expect `readdir(root)` to be empty after a failed build. This implies in-progress output is not left behind, including any temp file.
- The reaper tests write files directly with `writeFile`, bypassing `writeExport`.
