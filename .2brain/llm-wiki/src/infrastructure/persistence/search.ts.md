---
source: src/infrastructure/persistence/search.ts
source_sha256: 86187035b140c392dc5ee6835706ff0b39b11f82e27022c1b487c65db6021874
context_sha256: e23ab1b97b16eb8a8a4ad8f684a09b9144b439e30cf2e03d2e01c876d1ef8340
generated_at: 2026-12-14T08:02:08.174667+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/search.ts

## Purpose
Shared pagination, text-filter and sort helpers for the persistence layer. It centralizes search conventions in one place so services and repositories don't each reimplement them. It covers pagination defaults, safe regex construction for user-supplied search text, a stable sort order, and collation selection.

## Key elements
- `PaginationInput` / `PaginationResult` / `PaginatedMeta`: types for raw page/size, the normalized result (including the Mongo `skip`), and the response meta (`page`, `pageSize`, `totalItems`, `totalPages`).
- `MAX_CONFIGURED_PAGE_SIZE` (100): ceiling applied to the env-configured default page size. It mirrors `PageSize.maximum` in `openapi.yaml`, but the value is duplicated, not imported. It is exported so `readAll` callers can use the same page size.
- `normalizePagination(input)`: coerces `page` (minimum 1) and `pageSize`, and derives `skip`. A missing or invalid `pageSize` falls back to `min(100, NODE_SETTINGS_PAGINATION_PAGE_SIZE)`. A caller's explicit `pageSize` is not clamped.
- `buildPaginatedMeta(pagination, totalItems)`: builds the meta object, with `totalPages = ceil(totalItems / pageSize)`.
- `readAll(fetchPage, pageSize)`: fetches pages 1, 2, … until one comes back shorter than `pageSize`, and returns all items collected. Intended for complete exports such as personal-data (Art. 15) answers.
- `escapeRegex(value)`: escapes regex metacharacters so search text is matched literally.
- `toSearchPattern(value)`: accepts a string or number, strips C0 control characters and DEL, trims, then escapes. Returns `undefined` if nothing searchable is left.
- `addTextFilter(where, text, fields)`: sets `where.$or` to a case-insensitive `$regex` across the given fields. It does nothing when the pattern is `undefined`.
- `addRegexFilter(where, field, value)`: the same, for a single field.
- `DEFAULT_SORT`: `{ createdAt: -1, _id: -1 }`.
- `withTiebreaker(sort)`: appends `_id: -1` unless the sort already names `_id`.
- `SORT_COLLATION`: `{ locale: 'en', strength: 2 }`, which is case-insensitive.
- `SortSchema` / `sortCollation(schema, sort)`: returns `SORT_COLLATION` only if some sorted path is a free-text String (not an enum). Otherwise it returns `undefined`.
- `resolveSort(tokens, sortable)`: converts `-`-prefixed sort tokens into a Mongo sort through a wire-field-to-path whitelist. Details:
  - Unknown fields are dropped.
  - The first mention of a field wins.
  - `Object.hasOwn` is used so prototype keys can't resolve.
  - The result is closed with `_id`.
  - It returns `undefined` if no token survives.
- The file continues past what is shown here, with at least a helper that applies `resolveSort` to a whole filter bag. This page does not describe that part.

## Relationships
- `src/infrastructure/persistence/config.ts`: `normalizePagination` reads `persistenceConfig().NODE_SETTINGS_PAGINATION_PAGE_SIZE` from it.
- `src/infrastructure/persistence/create-repository.ts`, `src/modules/notes/services/crud.ts` and `src/modules/notes/services/personal-data.ts` are neighbors that consume these helpers. The code shown does not confirm which helper each one uses. The `readAll` docs point to personal-data exports as the intended use.
- Tests cover this file:
  - `tests/unit/infrastructure/persistence/search.test.ts` and `sort.test.ts` are unit tests.
  - `tests/cross-cutting/search-pagination.test.ts`, `search-regex.test.ts` and `search.property.test.ts` are cross-cutting tests.
  - `tests/unit/scripts/docs/document-facts.test.ts` is also a neighbor.

## Notes
- **Regex safety:** an empty pattern is never produced. `$regex: ''` matches every document, so `toSearchPattern` returns `undefined` and the filter helpers skip. A NUL character in a pattern would cause a 500 on a public endpoint, which is why control characters are stripped.
- **Stable paging:** `createdAt` is not unique and MongoDB's order for tied documents can change between queries. Count and page are separate queries, so sorts need the `_id` tiebreaker (`DEFAULT_SORT`, `withTiebreaker`, `resolveSort`).
- **Collation scope:** a collation applies to the whole query, including filters. `sortCollation` is therefore used only when a sorted path is free text, and it should apply to both the page and the count.
- **Page size validation:** out-of-range caller values are rejected at the HTTP edge with a 422 per `openapi.yaml`, not clamped here. The `NODE_SETTINGS_PAGINATION_PAGE_SIZE` env var is only a default.
- **`readAll` termination:** it assumes every call uses the same fixed `pageSize`, since a short page is taken as the last one. It accumulates into a single array to avoid quadratic copying.
- **Security docs:** `escapeRegex` references `docs/understand/security.md#why-search-text-is-escaped-before-it-reaches-regex`.
