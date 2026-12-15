---
source: tests/cross-cutting/personal-data-export-isolation.test.ts
source_sha256: d03a2588621add1d9107e6ac55946618b1e6f975c02abd2248f1a75eb43bf83c
context_sha256: 033634c1ceed9b0f5fffcd72cb835083e5c8bb0e2044702f3e4311be259079be
generated_at: 2026-12-14T12:59:24.246199+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/personal-data-export-isolation.test.ts

## Purpose
A cross-cutting test that checks one account's personal-data export contains nothing belonging to another account, across every enabled module at once. It seeds two accounts with rows in every export section that has a seeder, downloads A's export, and checks that none of B's data appears and that A's own data does. It guards object-level authorization (see `docs/understand/defences/authorization.md#object-level-whose-row-is-it`).

## Key elements
- **`NOT_SEEDED`**: map of export section name to the reason it has no seeder (for example `auditLog`, `apiKeys`, `profile`). Declared `as const satisfies Record<string, string>`. A comment says an entry is a decision not to prove the section, not a way to quiet the completeness check.
- **`exportedSections`**: the `section` names from the `personalData` of every module in `enabledModules`. Modules with `personalData === 'none'` are skipped.
- **Completeness test**: loads contributions with `loadContributions()` and asserts three things:
  - every exported section has a tagged seeder or a `NOT_SEEDED` reason;
  - every `NOT_SEEDED` key is a real exported section;
  - every seeded section is actually exported.
- **Isolation and canary test**:
  - Selects the spec-world contributions whose `personalData` tag is an exported section.
  - Creates a `user` (A) and a `customer`-role account (B) and seeds both worlds with `seedWorld`.
  - Downloads A's export with `requestAndDownloadExport`.
  - Asserts B's user id, B's email, and all of B's seeded markers are absent from the lowercased text of A's export.
  - Asserts each seeded section in A's export contains A's own marker, so an empty section cannot pass.
- **`afterEach`**: calls `settleInlineExports()`, then `emptyFileSandbox`.

## Relationships
- `src/modules.ts`: supplies `enabledModules`, which defines the sections the export is expected to contain.
- `src/modules/account/services/export.ts`: supplies `settleInlineExports`, which waits for background export builds to finish.
- `tests/support/spec-world.ts`: supplies `loadContributions` and `seedWorld`. Contributions carry the `personalData` tag, which links a seeder to an export section.
- `tests/support/http.ts`: supplies `authenticateAs` and `authenticateAsRole`, used to create the two accounts.
- `tests/support/account-export.ts`: supplies `requestAndDownloadExport`, which requests and downloads the export.
- `tests/support/erasure-sweep.ts`: supplies `textOf`, which flattens export data to searchable text.
- `tests/support/file-sandbox.ts`: supplies `emptyFileSandbox`, which clears the sandbox where exports are written.
- `tests/support/setup-test-db.ts`: `setupTestDb()` prepares the test database.
- `tests/support/contract.ts`: imported for its side effects only.

## Notes
- Adding a section to a module's export forces a choice: tag a spec-world seeder with its `personalData` section, or add a reasoned `NOT_SEEDED` entry. Otherwise the completeness test fails.
- Matching is case-insensitive: both the export text and the markers are lowercased.
- The export is built in the background, so the `afterEach` hook settles it and clears the sandbox between tests.
