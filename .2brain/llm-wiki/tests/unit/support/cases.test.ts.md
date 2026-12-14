---
source: tests/unit/support/cases.test.ts
generated_at: 2026-12-14T09:33:46.394782+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/cases.test.ts

## Purpose
Unit test for the module branch of the cases harness in `tests/support/cases.ts`. It checks that `describeCases('<module>/<topic>', …)` reads `src/modules/<module>/cases/<topic>.cases.yaml`, using a virtual file supplied through a mocked `fs`.

## Key elements
- `jest.mock('node:fs', …)`: spreads the real `fs` and overrides `readFileSync`. It returns inline YAML only when the path equals the file for `notes/example`, resolved from `__dirname` as `src/modules/notes/cases/example.cases.yaml`. Every other path goes to the real `readFileSync`.
- Virtual YAML: one case, `the module branch reads the module folder`, with `value: 1`. It is served by the mock only; the file is not expected to exist on disk.
- `describeCases('notes/example', caseBase.extend({ value: z.number() }), (one) => …)`: runs the harness against that virtual file. The schema extends `caseBase` with a numeric `value`, and the callback asserts `one.value` is `1`.

## Relationships
- Imports `describeCases` and `caseBase` from `@tests/cases`, which is `tests/support/cases.ts`. This is the code under test.
- Uses `zod` to define the case schema.

## Notes
- If the harness resolves the wrong path, the call reaches the real `readFileSync`, which throws ENOENT and fails this file.
- The virtual path is built inside the mock factory because jest hoists `jest.mock` above the file's constants.
- The bare `<topic>` branch is run by every cross-cutting conformance test, so this file only covers the `<module>/<topic>` branch.
