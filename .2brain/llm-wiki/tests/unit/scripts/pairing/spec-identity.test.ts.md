---
source: tests/unit/scripts/pairing/spec-identity.test.ts
source_sha256: 4d6e61d561231cdcf105b4d340d291104e7be5354e51f64173b347b496c89630
context_sha256: 0ef27a8460766505b35c91636901b86532d67e566e77b06924cb234400ac6064
generated_at: 2026-12-19T04:50:04.534691+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/pairing/spec-identity.test.ts

## Purpose
Unit tests for `scripts/pairing/spec-identity.ts`, the cross-repo contract check that confirms this backend repo and its sibling frontend repo hold identical copies of a fixed set of shared files. The comparison logic is tested against synthetic temp-directory roots, so the tests run when the sibling checkout is absent (CI, or a standalone clone of the boilerplate). A separate case, which is conditional, checks the real pair when the sibling sits beside this checkout. It reports as skipped when the sibling is missing, not as a quiet pass.

## Key elements
- **`makeRoot` / `root`**: `makeRoot` creates a temp directory (`spec-identity-` prefix) and writes the given files into it. `root` wraps it and records the path so `afterAll` can delete every temp root.
- **`sharedFiles(role, suffix?)`**: builds a full fixture for one side from `SHARED_FILES`. Contents are keyed by the pair's index, not its path, because the two repos spell some paths differently. A file added to the check is therefore covered automatically.
- **`sharedFilesWith` / `withoutFile`**: derive a fixture with one entry replaced or removed.
- **Constants**: `OPENAPI`, `ASYNCAPI` and `CONVENIENCE` (`shared/contracts/spectral.yaml`, deliberately not shared) are declared as variables to avoid the naming-convention lint rule on literal filename keys. `HERE` is `'backend'`, `THERE` is `'frontend'`, and `CROSS_PATH` is the first `SHARED_FILES` pair whose backend and frontend paths differ.
- **`describe('SHARED_FILES')`**:
  - Asserts the list contains the OpenAPI and AsyncAPI specs, the generated authorization-keys, frontend-links and cookies YAML, and the three webhook-sink TLS files (CA, cert, key). It also asserts the list has exactly 8 entries.
  - Asserts that a generated TypeScript output regenerated from a listed file (the generated AsyncAPI types file) is excluded.
  - Asserts at least one cross-path pair exists.
  - Asserts no path is listed twice on either side.
- **`describe('compareSharedFiles')`** (the visible part of the suite) covers these cases:
  - Identical copies all report `match`.
  - A cross-path pair matches across its two names, with `siblingFile` set to the frontend name.
  - A change on one side only reports `drift`.
  - A one-byte difference reports `drift`, with differing `ours` and `theirs` hashes.
  - A file the repos merely keep identical (the Spectral ruleset) produces no problems.
  - An empty sibling root yields `missing-there` for every file, with `theirs` undefined.
  - A file deleted on this side is reported.

## Relationships
- **`scripts/pairing/spec-identity.ts`**: the module under test. The file imports `SHARED_FILES`, `compareSharedFiles`, `formatSharedFileProblems`, `hashFile`, `sharedFileProblems` and the `RepoRole` type.
- **`scripts/pairing/paired-frontend-path.ts`**: the file imports `resolveFrontendPath` from it.
- **`tests/support/expect-warning.ts`**: the file imports `expectWarning` through the `@tests/expect-warning` alias.

## Notes
- `compareSharedFiles(there, here, HERE)` takes the sibling root first, then this repo's root, then this repo's role. Comparison results carry `status`, `file`, `siblingFile`, `ours` and `theirs`. The statuses seen are `match`, `drift` and `missing-there`.
- Missing files are reported as statuses, never thrown, so an unchecked-out sibling gets a different message from a forked contract.
- Membership rule recorded in the tests: a file belongs in `SHARED_FILES` only if it is produced in this repo and copied to the other. Files kept identical by convention, and outputs regenerated from a listed file, stay off the list.
