---
source: tests/unit/infrastructure/adapters/job-kinds.test.ts
source_sha256: 09e27881506df3e5d308bfbccaa367d21369fe3387111e9e1fff951148385c2f
context_sha256: 00a3e26818e9e814f42a003283866891f5013f580373971e2673a1854f2f6e36
generated_at: 2026-12-14T08:59:05.318528+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/job-kinds.test.ts

## Purpose
Unit tests for `src/infrastructure/adapters/job-kinds.ts`, which decides which worker role takes which kind of work. The tests pin down the routing split: mail must never queue behind an image decode, and a decode must never run in the process sized for mail.

## Key elements
- `describe('isServedBy')`: the single suite, exercising `isServedBy(role, { kind })`.
- Exactly-one-role test: parameterised over every entry of `JOB_KINDS`. For each kind, it filters the roles `'standard'` and `'heavy'` through `isServedBy` and expects exactly one match.
- Heavy routing test: a `'heavy'` job is served by the `heavy` role and not by `standard`.
- Light/external routing test: parameterised over `'light'` and `'external'`. Each is served by `standard` and not by `heavy`.

## Relationships
- Imports `JOB_KINDS` and `isServedBy` from `@infrastructure/adapters/job-kinds` (`src/infrastructure/adapters/job-kinds.ts`). It is the only module under test.

## Notes
- The exactly-one-role test iterates `JOB_KINDS`, so a newly added kind is checked automatically. It fails if the kind is served by no role or by both.
- The role list `['standard', 'heavy']` is hardcoded in the test. A new worker role would need to be added there.
- The explicit tests hardcode the kind names `heavy`, `light` and `external`. Adding a kind to `JOB_KINDS` does not require changing them.
