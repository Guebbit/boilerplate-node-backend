---
source: src/infrastructure/http/schemas.ts
source_sha256: 8bed86311d104bfe35e25e6d882fe48ea696d43adfba9000aa4ce7d1781bf7e2
context_sha256: 1e4c960d8c3ea3ee5e0e2a49e65b47e019ea2e77da6df07ccecd86fe5f2e3cd6
generated_at: 2026-12-29T05:19:23.462749+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/schemas.ts

## Purpose
Holds the Zod schemas for contract scalars that more than one endpoint accepts, such as pagination, the delete switch, booleans and locales. They are written once here instead of being re-derived in each controller. `readInput` decodes a transport but does not validate, so these schemas do the validating. The bounds are declared locally, not imported from the orval-generated client. `tests/cross-cutting/contract-scalars.test.ts` checks that they match the generated constants.

## Key elements
- `blankToUndefined(value)` maps `''`, `null` and `undefined` to `undefined`. A blank form field then counts as absent instead of causing a 422.
- `trimmedInto(field)` trims a string and then pipes it into the generated field schema. A whitespace-only value then fails that field's own `minLength` and other bounds.
- `wellFormedLocale(field)` adds a refinement to a generated `Locale` field. It requires a well-formed BCP 47 tag, using `isWellFormedLocale`. It works with optional or nullable wrappers, and absent or `null` values pass.
- `hardDeleteSchema` is a boolean that defaults to `false`, meaning soft delete. It is read as a value, not by presence, so `?hardDelete=false` does not hard-delete. Blank counts as absent.
- `pageSchema` is an optional integer from 1 to 10,000. It has no blank-means-absent handling, so an empty value gives a 422. It expects a number already decoded by `readInput`'s `numbers`.
- `pageSizeSchema` is an optional integer from 1 to 100. Blank counts as absent.
- `paginationSchema` is a strict object of `{ page, pageSize }`. Unknown keys give a 422, for endpoints that validate nothing else.
- `optionalBooleanSchema` is an optional boolean. It decodes text spellings with `parseFormBoolean` after `blankToUndefined`. Absent stays absent, with no default.
- The private constants `PAGE_SIZE_MAX` (100), `PAGE_MAX` (10,000) and `HARD_DELETE_DEFAULT` (`false`) are not exported.

## Relationships
- It imports `parseFormBoolean` from `src/infrastructure/http/request.ts`. `readInput` in that file decodes the transport, and these schemas validate the result.
- It imports `isWellFormedLocale` from `src/infrastructure/i18n/index.ts`. `locale-tag.ts` is an i18n neighbor.
- The doc comments say the list and search controller factories declare the `numbers` that `pageSchema` relies on. Their tests are `create-list-controller.test.ts` and `create-search-controller.test.ts`. `create-delete-controller.ts` is the delete-side neighbor, which relates to `hardDeleteSchema`.
- The notes controllers (`get-notes.ts`, `post-note.ts`, `update-note.ts`) and `title-rule.ts` are graph neighbors. These schemas are the shared scalars those endpoints build on.
- `tests/unit/infrastructure/http/schemas.test.ts` covers the schemas. `tests/cross-cutting/contract-scalars.test.ts` checks the bounds against the orval constants.

## Notes
- The bounds are duplicated on purpose. Orval flattens each shared `openapi.yaml` component into per-operation constants. Importing one of them would put a domain name in `infrastructure`. If the contract changes, the cross-cutting test shows the drift.
- `PAGE_MAX` times `PAGE_SIZE_MAX` caps the Mongo `skip` at 1,000,000 documents.
- Default values for pagination are not applied here. The code comments say `normalizePagination` in `@infrastructure/persistence/search` owns them.
- A repeated soft DELETE is a no-op. Undoing it goes through `POST /<collection>/:id/restore`.
