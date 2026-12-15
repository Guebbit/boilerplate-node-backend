---
source: tests/unit/infrastructure/adapters/job-kinds.test.ts
source_sha256: 09e27881506df3e5d308bfbccaa367d21369fe3387111e9e1fff951148385c2f
context_sha256: 00a3e26818e9e814f42a003283866891f5013f580373971e2673a1854f2f6e36
generated_at: 2026-12-14T13:41:00.765875+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/job-kinds.test.ts

## Purpose
Unit tests for `isServedBy` in `src/infrastructure/adapters/job-kinds.ts`. They pin down which worker role takes which kind of job. The split between the `standard` and `heavy` roles is the behaviour under test. A mail must never queue behind an image decode, and a decode must never run in the process sized for mail.

## Key elements
- **`isServedBy` describe block** holds all the tests.
- **Exactly-one-role test.** It runs once per entry in `JOB_KINDS` via `it.each`. For each kind it filters the roles `['standard', 'heavy']` by `isServedBy(role, { kind })` and expects exactly one match. No kind is left unserved, and none is served by both roles.
- **Heavy test.** A `heavy` job is served by the `heavy` role (`true`) and not by `standard` (`false`).
- **Light and external test.** It runs once for each of `'light'` and `'external'`. Each kind is served by `standard` (`true`) and not by `heavy` (`false`).

## Relationships
- Imports `JOB_KINDS` and `isServedBy` from `@infrastructure/adapters/job-kinds`, which resolves to `src/infrastructure/adapters/job-kinds.ts`. That module is the only code under test.
- `isServedBy` takes a role (`'standard'` or `'heavy'`) and an object with a `kind` field.

## Notes
- The kinds named explicitly in the tests are `heavy`, `light` and `external`. The exactly-one-role test iterates `JOB_KINDS`, so it also covers any kind added later. It does not check which role serves a new kind.
- If a new kind is added, the two explicit tests will not cover it. Only the exactly-one-role test will.
