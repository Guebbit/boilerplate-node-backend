---
source: tests/unit/scripts/ci/licence-check.test.ts
source_sha256: c75d5046e2f937b3a912f80af90e0943679b5654142796803c561d0de204bfda
context_sha256: 29288f3ad740c2330c1768933c7441f3f67dbeb3707d15626517369c64cc3d18
generated_at: 2026-12-24T04:38:18.376367+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/ci/licence-check.test.ts

## Purpose
Unit tests for `scripts/ci/licence-check.ts`. They pin down which packages in a lockfile need a licence review, which packages count as shipped, how a person's decisions (corrections and exceptions) settle a finding, and how the report is rendered. All tests run against a fixed date, `TODAY = '2026-12-23'`.

## Key elements
- **Helpers**
  - `allowFile(overrides)` builds an `AllowFile` that allows `MIT`, `ISC` and `CC-BY-3.0`, with no corrections or exceptions.
  - `lockOf(packages)` builds a `Lock` that already has a root `''` entry.
  - `exception(overrides)` builds an allow file with one exception for package `a` (`OFL-1.1`, review by `2027-06-20`).
  - `namesOf(lock, file)` returns the names of the findings.
- **`licenceFindings` tests**
  - A workspace `link` entry is skipped.
  - An allowed licence yields nothing.
  - `(MIT OR X)` passes, and `(MIT AND GPL-2.0-only)` fails.
  - An invalid SPDX string such as `AGPLv3.0` is reported with why `not on the list`, and does not throw.
  - A package with no licence field gets why `no licence field`, unless a correction names it. A corrected package goes to `reviewed` instead of `findings`.
  - A correction applies only while the licence field is missing.
  - Exceptions:
    - An exception is reviewed up to and including its `reviewBy` date.
    - After that date it becomes a finding with why `review date passed (YYYY-MM-DD)`.
    - An exception does not cover the same package under a different licence string.
- **`shippedPackages` tests**
  - A dev package reached from `mermaid` (or `vitepress`, including through `optionalDependencies`) counts as shipped. A plain dev package does not.
  - Dependencies resolve to the nearest nested copy, then fall back to parent `node_modules` folders, as Node does.
  - A finding's `shipped` flag is `false` when nothing shipped reaches it.
- **`licenceReport` tests**
  - A report with nothing to review says `Nothing to review.` and puts reviewed items in a `<summary>Already reviewed</summary>` fold.
  - Findings are split into `### In what we ship` and `### Development only` sections, as table rows.
- **`allowFileSchema` test**
  - The schema rejects unknown keys and accepts the plain shape.

## Relationships
Imports `allowFileSchema`, `licenceFindings`, `licenceReport` and `shippedPackages`, plus the `AllowFile` and `Lock` types, from `scripts/ci/licence-check.ts`. That script is the only module under test, and nothing is mocked.

## Notes
- Findings have the shape `{ name, version, licence, shipped, why }`. The result of `licenceFindings` is `{ findings, reviewed }`.
- The shipped-root names visible in the tests are `mermaid` and `vitepress`. Whether the script has others is not shown here.
- The `describe`, `it` and `expect` globals are not imported, so the test runner must provide them.
