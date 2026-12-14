---
source: src/infrastructure/http/schemas.ts
source_sha256: b74b2e759be6ea5cad02eb260757e7dfd8461b82ae145d374a3201a616591ff1
context_sha256: 796fc229d824f61b16a6ad6373f8d4240cff7aa5a6a385949464546f83c3740f
generated_at: 2026-12-14T07:54:22.850822+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/schemas.ts

## Purpose
Shared zod schemas for contract scalars that more than one HTTP endpoint accepts (pagination, delete mode, locale, trimmed text, booleans). `readInput` decodes a transport but does not validate, so these schemas are written once here instead of per controller. Bounds are declared locally rather than imported from the orval-generated client, and `tests/cross-cutting/contract-scalars.test.ts` checks they match the generated constants.

## Key elements
- `blankToUndefined(value)`: maps `''`, `null` and `undefined` to `undefined`, so an untouched form field counts as absent instead of causing a 422.
- `trimmedInto(field)`: trims a string and then pipes it into the generated field schema. Whitespace-only input therefore fails the contract's `minLength`, and the contract's bounds are not restated.
- `wellFormedLocale(field)`: adds a refinement to a generated locale field, requiring a well-formed BCP 47 tag via `isWellFormedLocale`. Absent or `null` values pass, and optional or nullable wrappers are supported.
- `hardDeleteSchema`: preprocesses with `blankToUndefined`, then `z.boolean().default(false)`, so the default is soft delete. It is read as a value, not as presence, because `'false'` is truthy.
- `pageSchema`: coerced integer, min 1, max `PAGE_MAX` (10,000), optional. Absent stays absent, because defaults belong to `normalizePagination`.
- `pageSizeSchema`: the same shape, with max `PAGE_SIZE_MAX` (100).
- `paginationSchema`: `z.strictObject` of `page` and `pageSize`. Unknown keys are rejected with a 422.
- `optionalBooleanSchema`: decodes boolean spellings via `parseFormBoolean(blankToUndefined(v))`. The result is optional and has no default. Unrecognised values fail `z.boolean()`.

## Relationships
- `@infrastructure/http/request`: provides `parseFormBoolean`, which `optionalBooleanSchema` uses. The module doc names `readInput` as the decoder that runs before these schemas.
- `@infrastructure/i18n`: provides `isWellFormedLocale`, used by `wellFormedLocale`. A failed refinement falls back to the generic translated "is not valid" message.
- `tests/cross-cutting/contract-scalars.test.ts`: verifies `PAGE_SIZE_MAX`, `PAGE_MAX` and the other bounds against the orval-generated constants.
- `tests/unit/infrastructure/http/schemas.test.ts`: unit tests for this module.
- Controllers (`get-notes`, `post-note`, `update-note`) and `create-delete-controller`: sit in the dependency graph around this file, and the helpers here are meant for endpoints like these. The file itself does not show which helper each one uses.
- `title-rule.ts` and `locale-tag.ts`: related in the graph, but this file does not show any direct interaction with them.

## Notes
- The constants are intentionally not imported from the generated client. `PageSize`, `Page` and `hardDelete` are shared `openapi.yaml` components that orval flattens into many per-operation constants. Importing one would put a domain name in `infrastructure`.
- `page` is capped at 10,000 so that the deepest Mongo `skip` is bounded at 10,000 × 100 = 1,000,000 documents.
- Never use `!!query.hardDelete`. The string `'false'` is truthy and would cause a permanent delete.
- Soft delete stamps `deletedAt` once, and a repeated DELETE is a no-op. Undoing it is `POST /<collection>/:id/restore`.
- `pageSchema` and `pageSizeSchema` leave defaults to `normalizePagination` (`@infrastructure/persistence/search`).
