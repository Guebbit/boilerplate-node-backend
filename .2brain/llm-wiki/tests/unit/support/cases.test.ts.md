---
source: tests/unit/support/cases.test.ts
generated_at: 2026-12-14T14:18:59.283315+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/cases.test.ts

## Purpose
Unit test for the module branch of the cases harness in `tests/support/cases.ts`. It checks that `describeCases('<module>/<topic>', …)` reads `src/modules/<module>/cases/<topic>.cases.yaml`, using a virtual file served through a mocked `fs`.

## Key elements
- **`jest.mock('node:fs', …)`**: spreads the real `fs` and overrides `readFileSync`. It returns an inline YAML string only when the path equals the virtual file `src/modules/notes/cases/example.cases.yaml`, resolved relative to `__dirname` (three levels up). This file is virtual and is not expected to exist on disk. Every other path goes to the real `readFileSync`.
- **Virtual YAML content**: a single case named "the module branch reads the module folder" with `value: 1`.
- **`describeCases('notes/example', caseBase.extend({ value: z.number() }), …)`**: the call under test. Its schema extends `caseBase` with a numeric `value`, and each case asserts `one.value` is `1`.

## Relationships
- Imports `caseBase` and `describeCases` from `@tests/cases`, which is `tests/support/cases.ts`. It exercises that file's module-path resolution.
- Uses `zod` to define the case schema.

## Notes
- If `describeCases` resolves the wrong path, the call reaches the real `readFileSync`, which throws ENOENT and fails this file.
- The virtual path is built inside the mock factory because jest hoists `jest.mock` above the file's constants.
- The file's header says the bare `<topic>` branch is run by every cross-cutting conformance test, so this file covers only the `<module>/<topic>` branch.
