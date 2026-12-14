---
source: tests/cross-cutting/permission-model-version-conformance.test.ts
source_sha256: c9dbed5907ae72932ba3cfec91c2e3c153936fadba77973a868c3a2131880ca0
context_sha256: e6c888faf267ac27fbc04956f0012267ce7a5bfe3b441af7443a23308be5b5ee
generated_at: 2026-12-14T08:31:10.395231+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/permission-model-version-conformance.test.ts

## Purpose
A conformance test that runs the shared YAML cases in `shared/cases/permission-model-version.cases.yaml` against the TypeScript `permissionModelVersion` function. The PHP twin must answer the same cases identically, so both implementations agree on the version a client sees for a given set of rule ids.

## Key elements
- `versionCase`: a zod schema extending `caseBase` with `ids` (array of strings, the rule ids) and `version` (non-negative integer, the expected result).
- `describeCases('permission-model-version', versionCase, ...)`: registers the cases under the name `permission-model-version`. For each case, the callback asserts `permissionModelVersion(one.ids)` equals `one.version`.

## Relationships
- `src/kernel/permissions.ts`: provides `permissionModelVersion` (imported via `@kernel/permissions`), the function under test.
- `tests/support/cases.ts`: provides `caseBase` and `describeCases` (imported via `@tests/cases`), the shared case-loading and test-registration helpers.

## Notes
- The cases live in the shared YAML file, not in this test, so changing expected versions means editing that file. The PHP side reads the same file.
- The file doesn't show how `describeCases` finds the YAML from the name `'permission-model-version'`. That mapping is presumably in the helper.
