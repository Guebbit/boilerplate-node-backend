---
source: tests/cross-cutting/audit-actions.test.ts
source_sha256: 42248f68f443e2337a62304d135739c79538b331ee8865ace55317fcdcd43d06
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T12:53:39.075355+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/audit-actions.test.ts

## Purpose
A cross-module test of the audit action vocabulary. Each module owns its actions in `src/modules/<name>/audit.ts`, so the test discovers those files on disk and asserts structural properties. It doesn't pin action strings by name, because a hardcoded list would have to name every domain and bring back the coupling the module split removed.

## Key elements
- `listAuditFiles()` reads `MODULES_ROOT` and returns `{ module, file }` for each module directory that has an `audit.ts`.
- `readActions(file)` dynamically imports the file and finds the exported object whose members are all strings, matching by shape because the export name differs per module. It returns `{}` if none is found. Importing the file for real means a module that fails to load fails the test.
- Test **"finds an audit vocabulary in every module that emits one"** is a canary. It checks that `MODULES_ROOT` is non-empty, that at least one `audit.ts` is found, and that each one declares at least one action. It deliberately avoids a literal count of modules.
- Test **"never lets two modules claim the same action string"** maps each action to its owning module and collects collisions as `"<action>" claimed by both X and Y`. It expects the list to be empty.

## Relationships
- Imports `MODULES_ROOT` from `@tests/paths`, which points at `tests/support/paths.ts`. It uses this to locate `src/modules`.

## Notes
- Duplicate action strings across modules type-check because the union collapses them. Only this runtime test catches them.
- The dotted-name format (`noun.noun`, lower snake_case, 2–4 segments) is intentionally not tested here. According to the header comment, ESLint checks `audit.ts` files, and schemas check the `rules.yaml` and core `security.*` actions when `regenerate` runs.
- The tests use `describe` and `it` without importing them, so they presumably come from globals in the test runner config.
