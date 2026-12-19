---
source: tests/unit/support/cases.test.ts
generated_at: 2026-12-19T04:51:19.180494+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/cases.test.ts

## Purpose
Unit test for the "module branch" of the cases harness in `tests/support/cases.ts`. It checks that `describeCases('<module>/<topic>', …)` reads `src/modules/<module>/cases/<topic>.cases.yaml`. It does this against a virtual YAML file, so it needs no real cases file.

## Key elements
- **`jest.mock('node:fs', …)`**: spreads the real `fs` and overrides `readFileSync`. It returns inline YAML for exactly one path, the virtual file `src/modules/notes/cases/example.cases.yaml`, and delegates every other path to the real `readFileSync`. The path is built inside the factory with `jest.requireActual('node:path')`, because jest hoists the factory above the file's constants.
- **Virtual YAML**: one case, named `the module branch reads the module folder`, with `value: 1`.
- **`describeCases('notes/example', caseBase.extend({ value: z.number() }), …)`**: runs the harness on that case. The callback asserts `one.value` is `1`.

## Relationships
- Imports `describeCases` and `caseBase` from `@tests/cases`, which is `tests/support/cases.ts`. That file is the harness under test.
- The harness reads cases through `fs`. That is how the mock intercepts the lookup.

## Notes
- The virtual file exists only inside the mock. Nothing at that path is expected on disk.
- A wrong path in the harness falls through to the real `readFileSync` and throws ENOENT, which fails this file.
- The bare `<topic>` branch (no module prefix) is not tested here. According to the file's header comment, every cross-cutting conformance test runs it.
- The mock only covers `node:fs`. A harness import of plain `'fs'` would not be intercepted by this mock.
