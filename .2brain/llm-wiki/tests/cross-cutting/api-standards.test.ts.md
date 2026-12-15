---
source: tests/cross-cutting/api-standards.test.ts
source_sha256: 31009eed57ded611523f091029202b530b1c38943e8844085a9dd2f4a29de41d
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T12:53:29.209794+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/api-standards.test.ts

## Purpose
Turns two REST standards stated in prose (the contract docs and module layout) into executable checks, so a new module can't follow them only partway. Both rules are read from source (module `openapi.yaml` fragments and `.ts` files under `src`), not from the generated bundle, so a failure points at a file someone edits.

## Key elements
- **`contracts`**: every module under `MODULES_ROOT` that has an `openapi.yaml`, parsed with `yaml` into a `Fragment`.
- **`SchemaNode` / `OperationNode` / `Fragment`**: minimal typed slices of the OpenAPI structure the checks read.
- **`enumValues(fragment, node)`**: returns a schema's enum values, following `enum`, `allOf` branches and local `#/components/schemas/` `$ref`s.
- **`sourceFiles(directory)`**: recursively lists `.ts` files, skipping any `tests` folder.
- **`callText(source, start)`**: extracts a call's text up to its matching closing parenthesis.
- **Rule 1, "a resource with a lifecycle status publishes required actions"**:
  - `lifecycleRecords` are schemas with a `status` enum of more than one value. Names matching `NOT_A_RECORD` (`Search|Export|Update|Create|Observability` prefixes) are excluded.
  - Checks: a canary that at least 3 records are found, that `actions` is a property and listed in `required` on every record, and that no `EXEMPT` entry has since published required `actions`. `EXEMPT` is currently empty.
- **Rule 2, "a 409 refusal carries an error code"**:
  - `CALL` matches `generateReject(409`, `refuse(409` and `rejectResponse(x, 409` in `src`. `refusals` records each call's `file:line` and text.
  - Checks: a canary of at least 20 refusals, that each names a `code` or `ERROR_CODES`, and that every code referenced through `ERROR_CODES` in a refusal's call text is declared under `x-error-codes` in a module fragment or in `shared/contracts/openapi.root.yaml`.

## Relationships
- Imports `MODULES_ROOT` and `REPO_ROOT` from `tests/support/paths.ts` (via the `@tests/paths` alias). They locate the module fragments, the `src` tree and the shared root contract.

## Notes
- The canary tests (minimum counts of 3 records and 20 refusals) exist so a layout change can't leave a sweep empty and passing. The 3-record floor is set to what the core modules alone clear.
- The 409 detection is regex-based. It only sees the three call shapes in `CALL`, and the code check looks for `code` or `ERROR_CODES` in the call text.
- The test globals `describe`, `it` and `expect` are not imported, so they come from the test runner's globals.
