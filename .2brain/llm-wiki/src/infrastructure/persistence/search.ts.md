---
source: src/infrastructure/persistence/search.ts
source_sha256: 86187035b140c392dc5ee6835706ff0b39b11f82e27022c1b487c65db6021874
context_sha256: 334ba8b54dc04ba2226178e55f373084b6f760bd24e42de196a3a4c788948eb9
generated_at: 2026-12-24T23:46:02.236118+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/search.ts

## Purpose
Shared pagination, filter and sort helpers for Mongo/Mongoose-backed repositories and services. It keeps these conventions in one place so services don't each reimplement them. It covers page normalization, safe regex search input, stable sort ordering, and collation selection.

## Key elements
- **`normalizePagination(input)`** returns `{ page, pageSize, skip }`. It coerces `unknown` page and pageSize values and clamps `page` to at least 1. If the caller gives no usable `pageSize`, it falls back to `NODE_SETTINGS_PAGINATION_PAGE_SIZE` from `persistenceConfig()`, capped at `MAX_CONFIGURED_PAGE_SIZE`. It does not cap a caller-supplied `pageSize`.
- **`MAX_CONFIGURED_PAGE_SIZE`** is 100. It caps only the configured default page size, and it is exported so `readAll` callers can use the same ceiling.
- **`buildPaginatedMeta(pagination, totalItems)`** returns `{ page, pageSize, totalItems, totalPages }`.
- **`readAll(fetchPage, pageSize)`** fetches page 1, 2, … until a page returns fewer than `pageSize` items. It returns all items collected. It is meant for complete exports, such as personal-data exports.
- **`escapeRegex(value)`** escapes regex metacharacters.
- **`toSearchPattern(value)`** accepts only strings or numbers. It strips C0 control characters and DEL, trims the result, and escapes it. It returns `undefined` when nothing searchable is left.
- **`addTextFilter(where, text, fields)`** sets a case-insensitive `$or` `$regex` clause across several fields. It does nothing if the pattern is `undefined`.
- **`addRegexFilter(where, field, value)`** does the same for a single field.
- **`DEFAULT_SORT`** is `{ createdAt: -1, _id: -1 }`.
- **`withTiebreaker(sort)`** appends `_id: -1` unless the sort already names `_id`.
- **`SORT_COLLATION`** is `{ locale: 'en', strength: 2 }`, which ignores case only.
- **`sortCollation(schema, sort)`** returns `SORT_COLLATION` if any sorted path is a free-text String (not an enum). Otherwise it returns `undefined`. It takes a minimal `SortSchema` that exposes `path(name)`.
- **`resolveSort(tokens, sortable)`** turns `-`-prefixed wire-field tokens into a Mongo sort through a whitelist. It ignores non-array input and non-string tokens, and the first mention of a field wins. It adds the `_id` tiebreaker and returns `undefined` if no token survives.
- **Types**: `PaginationInput`, `PaginationResult`, `PaginatedMeta`, `SortSchema`.
- The file continues past what is shown here. A further helper takes `resolveSort` off a whole filter bag.

## Relationships
- Reads `NODE_SETTINGS_PAGINATION_PAGE_SIZE` through `persistenceConfig()` in `config.ts`.
- `create-repository.ts` is a neighbor. Its comments reference `search()` and paging behavior, so it likely builds on these helpers.
- Service and repository neighbors (`api-keys`, `audit-logs`, `locales/entries`, `notes/crud`, `notes/personal-data`, `personal-tokens`, `users/read`, `users/get-users`) depend on these helpers for pagination, filters and sorting. `notes/personal-data` likely uses `readAll` for complete exports.
- Tests that cover this file's behavior: `tests/unit/infrastructure/persistence/search.test.ts`, `tests/cross-cutting/search-pagination.test.ts`, `search-regex.test.ts` and `search.property.test.ts`.

## Notes
- `normalizePagination` deliberately does not clamp caller-supplied `pageSize` values. Out-of-range values are rejected with a 422 at the HTTP schema layer, per `openapi.yaml`.
- Regex input must go through `toSearchPattern`, not `escapeRegex` alone.
  - A NUL character makes MongoDB reject the `$regex`, which would surface as a 500 on a public endpoint.
  - An empty pattern would match every document. That is why the function returns `undefined` rather than `''`.
- Any query that uses `skip` needs a total sort order. Use `withTiebreaker` or `DEFAULT_SORT`, otherwise tied documents can repeat or vanish across pages.
- `sortCollation` should be applied to both the page query and the count query. Collation loosens filters as well as sorting, so it is only enabled when a free-text path is sorted.
- `readAll` assumes every `fetchPage` call requests the same fixed `pageSize`. A short page is treated as the last one.
- `resolveSort` uses `Object.hasOwn` so tokens like `constructor` can't resolve through the prototype.
