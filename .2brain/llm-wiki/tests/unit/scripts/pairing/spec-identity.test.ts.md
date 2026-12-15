---
source: tests/unit/scripts/pairing/spec-identity.test.ts
source_sha256: 4d6e61d561231cdcf105b4d340d291104e7be5354e51f64173b347b496c89630
context_sha256: 0ef27a8460766505b35c91636901b86532d67e566e77b06924cb234400ac6064
generated_at: 2026-12-14T14:16:06.863015+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/pairing/spec-identity.test.ts

## Purpose
Unit tests for `scripts/pairing/spec-identity.ts`, the cross-repo contract check that verifies this (backend) repo and its sibling frontend repo hold byte-identical copies of a fixed set of shared files. The comparison logic is tested against synthetic temp-directory roots, so it runs even where the sibling checkout is absent. A second, conditional part checks the real neighbouring repo and is meant to report as skipped, not pass, when the sibling is missing. (The conditional real-pair section is described in the header comment; it is past the visible portion of the file.)

## Key elements
- **`makeRoot` / `root`**: create a temp directory populated with given `{path: contents}` files. `root` also records it so `afterAll` removes every temp root.
- **`sharedFiles(role, suffix?)`**: builds fixture contents for every entry in `SHARED_FILES`, keyed by that role's path spelling. Contents are keyed by pair *index*, not path, because the two repos name some files differently and only the bytes must match.
- **`sharedFilesWith` / `withoutFile`**: copy `sharedFiles(role)` with one entry replaced or removed.
- **Constants**: `OPENAPI`, `ASYNCAPI`, and `CONVENIENCE` (`shared/contracts/spectral.yaml`, a file deliberately not shared). `HERE = 'backend'` and `THERE = 'frontend'`. `CROSS_PATH` is the first `SHARED_FILES` pair whose backend and frontend paths differ.
- **`describe('SHARED_FILES')`**:
  - It contains the eight expected backend paths and nothing else (`size` is 8).
  - It excludes the generated async types output, since generated outputs are not listed.
  - It contains at least one cross-path pair.
  - It has no duplicate paths on either side.
- **`describe('compareSharedFiles')`** (visible cases):
  - Identical copies report all `match`, and `sharedFileProblems` returns `[]`.
  - A cross-path pair matches across its two names; the result exposes `siblingFile`.
  - A change on one side only gives `drift` for that file, and a one-byte difference gives `drift` with `ours !== theirs`.
  - A file that is kept identical but is not in the list is ignored.
  - An empty sibling root gives `missing-there` for every file, with `theirs` undefined; this is reported, not thrown.
  - A file deleted on this side is reported (the assertion is cut off).

## Relationships
- Imports `SHARED_FILES`, `compareSharedFiles`, `formatSharedFileProblems`, `hashFile`, `sharedFileProblems` and the `RepoRole` type from `scripts/pairing/spec-identity.ts`, the module under test.
- Imports `resolveFrontendPath` from `scripts/pairing/paired-frontend-path.ts`. Its use is beyond the visible portion; the header suggests it locates the real sibling checkout.
- Imports `expectWarning` from `@tests/expect-warning` (`tests/support/expect-warning.ts`). Its use is also beyond the visible portion.

## Notes
- Fixtures are derived from `SHARED_FILES` rather than hardcoded, so any file added to the check is covered automatically.
- Filenames are held in constants and used as computed keys because literal keys like `'openapi.yaml'` trip the naming-convention lint rule.
- Only `OPENAPI` is the same path on both sides. The async contract has a different name in each repo, so fixtures for the sibling's copy must use `CROSS_PATH`.
- Per the in-file comments, the membership rule for the list is "produced here, copied there". Convenience mirrors such as the Spectral ruleset are deliberately excluded.
