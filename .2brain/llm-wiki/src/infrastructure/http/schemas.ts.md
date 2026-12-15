---
source: src/infrastructure/http/schemas.ts
source_sha256: b74b2e759be6ea5cad02eb260757e7dfd8461b82ae145d374a3201a616591ff1
context_sha256: 5354bac4f932c6057b0a674c21c45f7030d1de1facfe27e3e18dba8355ac1509
generated_at: 2026-12-14T10:45:30.304186+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/schemas.ts

## Purpose
Shared zod schemas for contract scalars that more than one endpoint accepts (pagination, the delete switch, booleans, locale tags, trimmed text). `readInput` decodes a transport but does not validate, so these schemas are written once here instead of being re-derived per controller. Bounds are declared in this file, and `tests/cross-cutting/contract-scalars.test.ts` checks that they match the orval-generated constants.

## Key elements
- `blankToUndefined(value)`: maps `''`, `null` and `undefined` to `undefined`, so a blank form field counts as absent and not as an invalid value.
- `trimmedInto(field)`: trims a string and then pipes it into a generated field schema. Whitespace-only input then fails the contract's own `minLength`, and the bounds are not restated.
- `wellFormedLocale(field)`: refines a generated `Locale` field (optional, nullable or both) so the tag must be well-formed BCP 47, using `isWellFormedLocale`. Absent or `null` values pass.
- `hardDeleteSchema`: a boolean that defaults to `false` (soft delete). It is read as a value, not as presence.
- `pageSchema`: coerced integer from 1 to `PAGE_MAX` (10,000). It stays optional, with no default.
- `pageSizeSchema`: coerced integer from 1 to `PAGE_SIZE_MAX` (100). It stays optional, with no default.
- `paginationSchema`: a strict object of `{ page, pageSize }`. Unknown keys fail with a 422.
- `optionalBooleanSchema`: decodes the recognised boolean spellings with `parseFormBoolean`. It is optional and has no default.
- Private constants: `PAGE_SIZE_MAX`, `PAGE_MAX`, `HARD_DELETE_DEFAULT`.

## Relationships
- `src/infrastructure/http/request.ts` provides `parseFormBoolean`, which `optionalBooleanSchema` uses.
- `src/infrastructure/i18n/index.ts` provides `isWellFormedLocale`, which `wellFormedLocale` uses.
- The controllers and services in the graph (account update and signup, api-keys, audit-logs, locales, notes) and `src/infrastructure/surfaces/create-delete-controller.ts` appear to consume these schemas. The delete controller is the natural user of `hardDeleteSchema`.
- `src/modules/locales/model.ts` and `src/infrastructure/i18n/locale-tag.ts` sit in the locale area, alongside `wellFormedLocale`.
- `normalizePagination` in `@infrastructure/persistence/search` is the authority on pagination defaults, which is why the page schemas apply none.

## Notes
- The bounds are declared here instead of imported from the orval client. `PageSize`, `Page` and `hardDelete` are shared `openapi.yaml` components that orval flattens into many per-operation constants. Importing one would put a domain name in `infrastructure`.
- `'false'` is a truthy string. For that reason booleans are decoded as values, and unrecognised spellings fail validation with a 422 and are not guessed at.
- `PAGE_MAX` × `PAGE_SIZE_MAX` caps the deepest Mongo `skip` at 1,000,000 documents.
- Soft delete is idempotent: a repeated DELETE is a no-op, and undoing it is `POST /<collection>/:id/restore`.
