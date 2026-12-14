---
source: tests/cross-cutting/api-standards.test.ts
source_sha256: 07710ae8e180c9ad15bb03cb3d0eb8b35c8fb8729066604a9971811c3e6e790b
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T08:26:24.377354+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/api-standards.test.ts

## Purpose
Turns two REST standards, stated in prose in the contract and module-layout docs, into executable checks so a new module cannot satisfy them only partially. Both rules are checked against editable source (per-module `openapi.yaml` fragments and `.ts` files under `src/`), never the generated bundle, so a failure points at a file a developer actually edits.

## Key elements
- **`contracts`**: every module under `MODULES_ROOT` that has an `openapi.yaml`, parsed with `yaml` into a `Fragment`.
- **`SchemaNode` / `OperationNode` / `Fragment`**: minimal typings for the parts of the OpenAPI fragments these checks read (`x-error-codes`, `paths`, `components.schemas`).
- **`enumValues(fragment, node)`**: returns a schema's enum values, following local `#/components/schemas/` `$ref`s and `allOf` branches.
- **`sourceFiles(directory)`**: recursively lists `.ts` files, skipping folders named `tests`.
- **`callText(source, start)`**: extracts a call's text up to its matching closing parenthesis.
- **Suite "a resource with a lifecycle status publishes required actions"**:
  - Selects schemas whose `status` property has more than one enum value, excluding names matching `NOT_A_RECORD` (`Search|Export|Update|Create|Observability` prefixes).
  - Checks that `actions` is both a property and listed in `required`, with `EXEMPT` (currently empty) as an allowlist.
  - Includes a canary test (at least one record found) and a staleness test that fails if an exempt record now publishes required `actions`.
- **Suite "a 409 refusal carries an error code"**:
  - Finds `generateReject(409…`, `refuse(409…` and `rejectResponse(<arg>, 409…` calls in `src/` via the `CALL` regex.
  - Checks each has a canary (at least one found), names a `code` or mentions `ERROR_CODES`, and that every code referenced through an `ERROR_CODES.<name>` member access in those calls is declared in some fragment's `x-error-codes` or in `shared/contracts/openapi.root.yaml`.

## Relationships
- Imports `MODULES_ROOT` and `REPO_ROOT` from `tests/support/paths.ts` (via the `@tests/paths` alias) to locate the module fragments, the `src` tree and the shared root contract.

## Notes
- The canary tests only assert at least one match, so they catch a changed layout that would otherwise leave a sweep empty and passing.
- Detection is regex and text based, not AST based. The 409 call pattern recognizes only the three named helpers, and the "names a code" check accepts `code` followed by `,`, `:` or `}`, or any `ERROR_CODES` mention.
- Failures are reported as `module.Schema` ids or `path:line` locations.
- Codes owned by no module (idempotency, rate limits) live in `shared/contracts/openapi.root.yaml`, which the last test includes.
