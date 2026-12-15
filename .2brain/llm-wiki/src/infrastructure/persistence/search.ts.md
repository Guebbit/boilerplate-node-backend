---
source: src/infrastructure/persistence/search.ts
source_sha256: 86187035b140c392dc5ee6835706ff0b39b11f82e27022c1b487c65db6021874
context_sha256: 6c06cb646e70ac90d88b15f334e2f66270385e971b76880b5daf628be2fffbaf
generated_at: 2026-12-14T10:53:47.587808+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/search.ts

## Purpose
Shared pagination, text-filter and sort helpers for Mongo/Mongoose-backed repositories and services. It centralizes the conventions for normalizing page/size input, building pagination meta, safely turning user text into `$regex` filters, and producing stable, whitelisted sorts. New filter conventions then change in one place rather than in every service.

## Key elements
- **`normalizePagination(input)`**: Coerces raw `page`/`pageSize` (typed `unknown`) into `{ page, pageSize, skip }`.
  - Page is floored at 1.
  - A missing, zero or non-numeric `pageSize` falls back to `NODE_SETTINGS_PAGINATION_PAGE_SIZE` from `persistenceConfig()`, capped at `MAX_CONFIGURED_PAGE_SIZE`.
  - An explicit caller `pageSize` is not clamped here. Range checks happen at the HTTP edge.
- **`MAX_CONFIGURED_PAGE_SIZE`** (100): Ceiling for the configured default page size. It is also exported for `readAll` callers.
- **`buildPaginatedMeta(pagination, totalItems)`**: Returns `{ page, pageSize, totalItems, totalPages }`.
- **`readAll(fetchPage, pageSize)`**: Fetches page 1, 2, … until a page returns fewer than `pageSize` items, and returns all items collected. It exists so personal-data exports are never silently truncated.
- **`escapeRegex(value)`**: Escapes regex metacharacters so search text is matched literally.
- **`toSearchPattern(value)`**: Accepts a string or number, strips C0/DEL control characters, trims, then escapes. Returns `undefined` if nothing searchable remains.
- **`addTextFilter(where, text, fields)`**: Sets `where.$or` to case-insensitive `$regex` clauses across the given fields.
- **`addRegexFilter(where, field, value)`**: Sets a case-insensitive `$regex` on a single field.
- **`DEFAULT_SORT`**: `{ createdAt: -1, _id: -1 }`.
- **`withTiebreaker(sort)`**: Appends `_id: -1` unless the sort already names `_id`.
- **`SORT_COLLATION`**: `{ locale: 'en', strength: 2 }`, a case-insensitive collation.
- **`SortSchema`**: Minimal interface (`path(name)`) that `sortCollation` reads from a Mongoose schema.
- **`sortCollation(schema, sort)`**: Returns `SORT_COLLATION` only if some sorted path is a free-text String (not an enum). Otherwise it returns `undefined`.
- **`resolveSort(tokens, sortable)`**: Turns `-`-prefixed sort tokens into a Mongo sort through a wire-field → Mongo-path whitelist.
  - Uses `Object.hasOwn`, so prototype keys are ignored.
  - The first mention of a field wins.
  - Appends the `_id` tiebreaker.
  - Returns `undefined` if no token survives.
- A further helper follows `resolveSort`, which applies it to a whole filter bag. That part of the file is not covered here.

## Relationships
- **`config.ts`**: `normalizePagination` calls `persistenceConfig()` to read the default page size.
- **`create-repository.ts`**: A sibling persistence module in the dependency graph. Its `search()` is the paging path that `DEFAULT_SORT`, `withTiebreaker` and the collation helpers are documented for.
- **Module services and repositories** (api-keys, audit-logs, locales entries, notes crud/personal-data, users read and `get-users` controller): These are consumers of the pagination, filter and sort helpers. `src/modules/notes/services/personal-data.ts` fits the `readAll` use case.
- **Tests**: `search.test.ts`, `sort.test.ts`, and the cross-cutting pagination, regex and property tests cover these helpers.

## Notes
- **Escaping is a security measure.** Unescaped `$regex` input is a DoS risk on public search endpoints. Control characters (NUL especially) would otherwise cause a server-side 500.
- **`undefined` from `toSearchPattern` is deliberate.** An empty `$regex` matches every document, so `addTextFilter` and `addRegexFilter` do nothing when no pattern remains.
- **Any query that uses `skip` needs a total order.** Sorting on a non-unique key such as `createdAt` can repeat or skip rows across pages, which is why `_id` is added.
- **Collation loosens filters as well as sorting.** It applies to the whole query, so it is only used when a free-text path is sorted. It should be used for both the page query and the count.
- **`readAll` assumes every call requests the same fixed `pageSize`.** A short page is treated as the last one.
- **`MAX_CONFIGURED_PAGE_SIZE` duplicates `PageSize.maximum` from `openapi.yaml`.** It is repeated deliberately, because the env-configured default never passes through request schema validation.
