---
source: tests/cross-cutting/permission-model-version-conformance.test.ts
source_sha256: c9dbed5907ae72932ba3cfec91c2e3c153936fadba77973a868c3a2131880ca0
context_sha256: e6c888faf267ac27fbc04956f0012267ce7a5bfe3b441af7443a23308be5b5ee
generated_at: 2026-12-14T12:58:53.380435+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/permission-model-version-conformance.test.ts

## Purpose
A conformance test that runs `permissionModelVersion` against the shared case file `shared/cases/permission-model-version.cases.yaml`. The same cases are used by the PHP twin, so both implementations must give identical answers for the same set of rule ids.

## Key elements
- `versionCase`: a zod schema that extends `caseBase`. It adds `ids` (an array of strings, the rule ids) and `version` (a non-negative integer, the version a client should see).
- `describeCases('permission-model-version', versionCase, ...)`: loads and validates the cases, then runs the callback once per case. The callback asserts `permissionModelVersion(one.ids)` is `one.version`.

## Relationships
- `src/kernel/permissions.ts`: provides `permissionModelVersion`, the function under test. It is imported through the `@kernel` alias.
- `tests/support/cases.ts`: provides `caseBase` and `describeCases`. It is imported through the `@tests/cases` alias. The test relies on it for the shared-case loading and test-registration machinery.

## Notes
- The cases live in a YAML file outside this test and are shared with the PHP implementation. To change expected behavior, edit the YAML so both sides stay in sync. Don't add expectations in this file.
- The test file only defines the schema and the assertion. How `describeCases` finds and parses the YAML is defined in `tests/support/cases.ts`.
