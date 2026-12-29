---
source: src/infrastructure/http/schemas.ts
source_sha256: 8bed86311d104bfe35e25e6d882fe48ea696d43adfba9000aa4ce7d1781bf7e2
context_sha256: 5354bac4f932c6057b0a674c21c45f7030d1de1facfe27e3e18dba8355ac1509
generated_at: 2026-12-29T06:07:48.328868+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/schemas.ts

## Purpose
Holds the zod schemas for the few contract scalars that more than one endpoint accepts: pagination, the hard-delete switch, booleans, trimmed text, and well-formed locales. `readInput` decodes a transport but does not validate, so these are written once here instead of being re-derived in each controller. Bounds are declared locally. `tests/cross-cutting/contract-scalars.test.ts` checks that they match the orval-generated constants.

## Key elements
- `blankToUndefined(value)`: maps `''`, `null` and `undefined` to `undefined`, so a blank form field counts as absent rather than causing a 422.
- `trimmedInto(field)`: trims a string and then pipes it into the generated field schema. The field's own bounds still apply, and a whitespace-only value reads as empty.
- `wellFormedLocale(field)`: refines a generated `Locale` field so the tag must be well-formed BCP 47, using `isWellFormedLocale`. It works whether the field is optional, nullable or both. Absent or `null` values pass.
- `hardDeleteSchema`: a boolean that defaults to `false` (soft delete). A blank value is treated as absent.
- `pageSchema`: an optional integer from 1 to 10,000. A blank value is not treated as absent, so it gives a 422.
- `pageSizeSchema`: an optional integer from 1 to 100. A blank value is treated as absent.
- `paginationSchema`: a strict object of `{ page, pageSize }`. Unknown keys give a 422.
- `optionalBooleanSchema`: an optional boolean. It decodes string spellings through `parseFormBoolean`, and blanks become `undefined`. It has no default.
- Private constants `PAGE_SIZE_MAX` (100), `PAGE_MAX` (10,000) and `HARD_DELETE_DEFAULT` (`false`) are not exported.

## Relationships
- Imports `parseFormBoolean` from `src/infrastructure/http/request.ts`. `optionalBooleanSchema` uses it to decode form and query spellings.
- Imports `isWellFormedLocale` from `src/infrastructure/i18n`, which `wellFormedLocale` uses.
- The comments say `readInput`'s `numbers` option (declared by the list and search factories) decodes `page` from query text. They also say `normalizePagination` in `@infrastructure/persistence/search` owns pagination defaults.
- The neighbor list includes `create-delete-controller.ts`, the account, api-keys, audit-logs, locales and notes controllers, `signup.ts` and `locales/model.ts`. These are the shared scalars' consumers, but this file doesn't show which schemas each one uses.

## Notes
- The bounds are copied here on purpose. `PageSize`, `Page` and `hardDelete` are shared `openapi.yaml` components, and orval flattens each into many per-operation constants. Importing one of those would put a domain's name in `infrastructure`.
- Don't read `hardDelete` by presence (`!!query.hardDelete`). The string `'false'` is truthy, so `?hardDelete=false` would hard-delete.
- Unrecognised boolean spellings fail validation (422) instead of being guessed.
- A repeated soft DELETE is a no-op. Undoing it is `POST /<collection>/:id/restore`.
- `PAGE_MAX` × `PAGE_SIZE_MAX` bounds the deepest Mongo `skip` to 1,000,000 documents.
