---
source: tests/unit/scripts/pairing/spec-identity.test.ts
generated_at: 2026-12-14T09:30:50.770011+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/pairing/spec-identity.test.ts

## Purpose
Unit tests for `scripts/pairing/spec-identity.ts`, the cross-repo contract check that verifies shared files (OpenAPI/AsyncAPI specs, generated rules, TLS fixtures) are byte-identical between this backend repo and its paired frontend checkout. The file tests two things: the comparison logic, driven against synthetic temp-directory roots so it runs even when no sibling checkout exists, and, per the header comment, a conditional "real pair" check against the actual neighbouring repo that reports as skipped when the sibling is absent. The visible portion of the file covers only the logic tests; the real-pair case is not shown here.

## Key elements
- `makeRoot(files)` / `root(files)`: create a temp repo root (`mkdtempSync`) populated with the given file contents. `root` also records it for cleanup in `afterAll`.
- `sharedFiles(role, suffix?)`: builds fixture contents for every `SHARED_FILES` entry, spelled with the given role's paths. Contents are keyed by the pair's index, not its path, so both sides hold the same bytes under different names.
- `sharedFilesWith(role, file, contents)` and `withoutFile(role, file)`: replace or remove one entry in a fixture.
- Constants: `OPENAPI`, `ASYNCAPI` and `CONVENIENCE` (`shared/contracts/spectral.yaml`, a file deliberately not shared) are declared as named constants because literal filename keys trip the naming-convention lint rule. `HERE = 'backend'` and `THERE = 'frontend'` are the roles. `CROSS_PATH` is the first `SHARED_FILES` pair whose backend and frontend paths differ.
- `describe('SHARED_FILES')`:
  - It contains the eight expected backend paths and nothing else.
  - It excludes the generated async types output (`asyncapi.generated.ts` under `src/types/`), which is regenerated from a listed file.
  - It holds at least one cross-path pair.
  - It has no duplicate paths on either side.
- `describe('compareSharedFiles')`, as far as it is visible:
  - Identical copies report `match` for every file.
  - A cross-path pair matches across its two names, with `siblingFile` set.
  - A change on one side only is reported as `drift`.
  - A one-byte difference is reported as `drift`, with `ours` and `theirs` differing.
  - The non-shared convenience file produces no problems.
  - An empty sibling root yields `missing-there` for every file, with `theirs` undefined.
  - A file deleted on this side is reported.

## Relationships
- `scripts/pairing/spec-identity.ts`: the module under test. The file imports `SHARED_FILES`, `compareSharedFiles`, `formatSharedFileProblems`, `hashFile`, `sharedFileProblems` and the `RepoRole` type.
- `scripts/pairing/paired-frontend-path.ts`: `resolveFrontendPath` is imported. Its use is not in the visible portion, but it is presumably used by the real-pair case.
- `tests/support/expect-warning.ts`: `expectWarning` is imported via the `@tests/expect-warning` alias. Its use is not in the visible portion.

## Notes
- Fixtures are derived from `SHARED_FILES`, so a file added to the list is automatically covered by every case, and cannot be added without being covered.
- Fixture contents are keyed by pair index because the two repos spell some paths differently. Keying by path would make every pair read as forked.
- Membership rule recorded in the tests: a file belongs in the list only if it is produced in this repo and copied to the other. Files that are merely kept identical by convention, and outputs regenerated from listed files, are excluded.
- The `SHARED_FILES` test asserts exactly 8 entries, so adding or removing a shared file requires updating that count.
- Temp roots are removed once, in `afterAll`, even though the `roots` comment says "after each case".
