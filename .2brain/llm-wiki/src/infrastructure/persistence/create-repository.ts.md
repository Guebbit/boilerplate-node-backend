---
source: src/infrastructure/persistence/create-repository.ts
source_sha256: fc2bf7d52533da03a4b273b66c5626243c127feb1ce56c2846f25c4ce617ea9d
context_sha256: 318f6702cf031e9b54cfb87a37afeb0efc9acc521f89f8c6f4111635253b983a
generated_at: 2026-12-14T08:00:29.498294+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/create-repository.ts

## Purpose
The generic repository factory that every module's `repository.ts` builds on. It provides CRUD plus search against a Mongoose model and a declared `SearchSpec`. This keeps modules from hand-rolling `$regex`/`$elemMatch`/`ObjectId` conversion or the lean→normalized mapping. A module spreads the factory's result into its own repository object (no `extends`, no protected hooks). A module that can't honour part of the contract can therefore narrow its own type instead of inheriting a method it must break.

## Key elements
- **`createRepository`**: the factory, configured with the model, a `SearchSpec` and a `transform` (`SerializeTransform`). It takes a `TWire` type parameter for the wire shape. Its definition is cut off in the visible portion of the source, so only these inputs are known.
- **`SearchSpec`**: declares what a collection can be filtered or sorted by. Each key maps a caller-facing filter key to a Mongo path.
  - `objectIds`: coerced to `ObjectId`.
  - `exact`: trimmed verbatim match.
  - `booleans`: must already be real booleans.
  - `regex` / `arrayRegex`: case-insensitive match on a field, or on any element of an array field.
  - `text`: paths searched together by the single `text` filter.
  - `sortable`: wire field → Mongo path. A field absent here is unsortable.
  - `ranges` / `dateRanges`: min/max filter keys per path.
  - `presence`: boolean filter on whether a field is set.
  - `softDelete`: path of the soft-delete stamp, driven by the `deleted` filter (`only` / `exclude` / `include`).
- **`buildWhere(filters, spec)`**: compiles a filter bag into a Mongo query. It is also exposed as a bound `buildWhere` on the factory result so aggregations can build a `$match` from the same rules.
- **`FindAllOptions`**: `sort`, `collation`, `skip` and `limit`. `findAll` limits to `FIND_ALL_LIMIT` (1000) when no limit is given. This is a backstop, not a page size.
- **`PaginatedResult<TWire>`**: `{ items, meta }`, where `meta` is a `PaginatedMeta`.
- **`Lean<TDocument>`**: the shape `.lean()` returns. It has no `Document` machinery and no `id` virtual, but keeps `_id`.
- **`Wire<TDocument>`**: `Lean` with `_id` replaced by a string `id`. It is the default wire shape for a plain `_id` → `id` rename.
- **`toObjectId(value)`**: coerces to `Types.ObjectId` and throws on a malformed id.
- **`isObjectIdString(id)`**: type guard for a string of exactly 24 hex characters, in either case. It uses Mongoose `isObjectIdOrHexString`. This is the codebase's single id check.
- **`toStoredId(id)`**: lower-cases an id string. Non-id text is returned unchanged.

## Relationships
- Imports pagination, filter and sort helpers from `search.ts`: `normalizePagination`, `buildPaginatedMeta`, `addTextFilter`, `addRegexFilter`, `toSearchPattern`, `DEFAULT_SORT`, `withTiebreaker`, `sortCollation`, `sortOf`, `SORT_COLLATION`, and the `PaginatedMeta` type.
- Imports `checkedDelete`, `fencedSave` and the `DeleteOutcome` type from `versioning.ts` for deletes and saves.
- Imports the `SerializeTransform` type from `serialize.ts`.
- Per its header, `src/modules/notes/repository.ts` and other module repositories spread the factory's result.
- Tests that exercise it include `tests/unit/infrastructure/persistence/create-repository.test.ts` and the integration tests `find-all-cap`, `find-by-id-raw` and `search-collation`.
- Other neighbors (`ids.ts`, `idempotency.ts`, `image-writeback.ts`, `translatable-columns.ts`, `src/kernel/access/query.ts`, notes `crud.ts` and `personal-data.ts`) are related in the dependency graph. The visible portion of the file shows no direct interaction with them.

## Notes
- Empty, blank or nullish filter values are skipped everywhere, so `?text=` means no filter rather than matching the empty string.
- Boolean filters (`booleans`, `presence`) must be decoded by controllers beforehand. `?active=false` arrives as the truthy string `'false'`, and the repository deliberately does not re-coerce it.
- `objectIds` accepts an array (`$in`) or a scalar. A malformed id throws instead of silently returning an empty page. An empty array adds no filter.
- `softDelete` has no default. Without a `deleted` filter an internal read sees every row, and the HTTP contract owns the `exclude` default.
- `regex` uses `addRegexFilter`. `arrayRegex` uses `toSearchPattern`, which also strips control characters (a NUL would otherwise cause a 500). Both guard against regex injection (ReDoS).
- Range bounds are optional and independent. A non-numeric or unparseable bound is dropped rather than sent to Mongo.
- `toObjectId` throws deliberately. An aggregation `$match` does not cast like `find()`, so a raw string there would match nothing.
- `buildWhere` takes `filters: object` rather than `Record<string, unknown>`. Generated request DTOs are interfaces, which have no implicit index signature, so the cast is confined inside `buildWhere`.
