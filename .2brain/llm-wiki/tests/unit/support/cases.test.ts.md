---
source: tests/unit/support/cases.test.ts
source_sha256: f71b424f50e3bd915ff355b2e199f1809e5d74ea40e8d107212bd1f0dd48b73d
context_sha256: 6d35aa42d5817051634a5494dbd7fd04951377319a3ad933c43e6dd46884acdf
generated_at: 2026-12-24T04:40:32.828724+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/cases.test.ts

## Purpose
Unit test for the "module branch" of the cases harness in `tests/support/cases.ts`. It checks that `describeCases('<module>/<topic>', …)` reads `src/modules/<module>/cases/<topic>.cases.yaml`, using a mocked `fs` that serves one virtual YAML file. If the path is wrong, the call reaches the real `readFileSync`, throws ENOENT, and the test file fails.

## Key elements
- `jest.mock('node:fs', …)`: keeps the real `fs` but overrides `readFileSync`. It returns inline YAML for `src/modules/notes/cases/example.cases.yaml` and passes every other path to the real implementation. Other paths include jest's own reads and the real cases files.
- Virtual YAML content: one case, named "the module branch reads the module folder", with `value: 1`.
- `describeCases('notes/example', caseBase.extend({ value: z.number() }), …)`: the actual test. It loads the virtual file, validates cases against a zod schema extending `caseBase`, and asserts `one.value` is `1`.

## Relationships
- Imports `caseBase` and `describeCases` from `@tests/cases`, which is `tests/support/cases.ts`. This file exercises that harness's `<module>/<topic>` path resolution.
- Uses `zod` to define the case schema.

## Notes
- The virtual path is built inside the mock factory, not from top-level constants, because jest hoists `jest.mock` above the file's other declarations.
- The path is resolved with `__dirname` plus three `..` segments, which puts the repo root at `tests/unit/support/../../..`.
- The bare `<topic>` form is not tested here. The header says it is run by every cross-cutting conformance test.
