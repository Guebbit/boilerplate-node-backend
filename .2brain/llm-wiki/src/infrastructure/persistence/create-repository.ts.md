---
source: src/infrastructure/persistence/create-repository.ts
source_sha256: fc2bf7d52533da03a4b273b66c5626243c127feb1ce56c2846f25c4ce617ea9d
context_sha256: 094e9a16557b0cabd91ce3149bf8e65ac247acce95f17ba7b58558ba4d3a70bd
generated_at: 2026-12-14T10:51:49.080312+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/create-repository.ts

## Purpose
The generic repository factory that every module's `repository.ts` builds on. It provides CRUD plus search against a Mongoose model and a declared `SearchSpec`. Modules therefore don't hand-roll `$regex`/`$elemMatch`/`ObjectId` conversion or the lean→normalized mapping. A module spreads the factory result into its own repository object. There is no `extends` and no protected hook, so a module that can't honour part of the contract narrows its own type.

## Key elements
- **`createRepository`**: the factory. The visible part of the file shows its configuration (a model, a `SearchSpec`, a `transform`, and a `TWire` type parameter). The rest of its body is not shown here.
- **`SearchSpec`**: per-collection declaration of what can be filtered or sorted. Each key maps a filter key to a Mongo path:
  - `objectIds`, `exact`, `booleans`, `regex`, `arrayRegex`
  - `text` (a list of paths searched together)
  - `sortable`
  - `ranges`, `dateRanges`
  - `presence`
  - `softDelete`
- **`buildWhere(filters, spec)`**: compiles a filter bag into a Mongo query. It is exposed on the factory result, so a repository with an aggregation can build a `$match` from the same rules.
- **`Lean<TDocument>`**: the shape `.lean()` returns. It has no `Document` machinery and no `id` virtual, but keeps `_id`.
- **`Wire<TDocument>`**: `Lean` without `_id`, plus a string `id`. This is the default output of a plain `_id` → `id` rename.
- **`FindAllOptions`**: `sort`, `collation`, `skip` and `limit`. `limit` defaults to `FIND_ALL_LIMIT` (1000), a backstop against unbounded scans rather than a page size.
- **`PaginatedResult<TWire>`**: `{ items, meta }`.
- **`toObjectId`**: coerces a value to `ObjectId`. It throws on a malformed id.
- **`isObjectIdString`**: type guard for a string of exactly 24 hex characters. It uses Mongoose `isObjectIdOrHexString` and is described as the codebase's one id check.
- **`toStoredId`**: lower-cases a valid id and returns any other text unchanged.

## Relationships
- **`./search`**: supplies pagination (`normalizePagination`, `buildPaginatedMeta`), the filter helpers (`addTextFilter`, `addRegexFilter`, `toSearchPattern`), and the sort and collation helpers (`DEFAULT_SORT`, `withTiebreaker`, `sortCollation`, `sortOf`, `SORT_COLLATION`). It also supplies the `PaginatedMeta` type.
- **`./versioning`**: imports `checkedDelete`, `fencedSave` and the `DeleteOutcome` type. The visible part of the file doesn't show how they are used.
- **`./serialize`**: imports the `SerializeTransform` type.
- **Module repositories** (`account`, `api-keys`, `audit-logs`, `locales`, `notes`): these are the consumers the header describes. They build on this factory.
- **Other neighbors** (`src/infrastructure/http/ids.ts`, `src/infrastructure/http/middlewares/idempotency.ts`, `src/infrastructure/persistence/image-writeback.ts`, `src/infrastructure/persistence/translatable-columns.ts`, `src/kernel/access/query.ts`, the audit-logs service and its test): they are related in the dependency graph. The visible portion of this file doesn't show how it interacts with them.

## Notes
- Empty, blank or nullish filter values are skipped, so `?text=` means no filter.
- `booleans` and `presence` require values that are already booleans. Controllers must decode them first, because `?active=false` arrives as the truthy string `'false'`. The type is checked and not coerced.
- `objectIds` accepts a scalar or an array (`$in`), and a malformed id throws. An empty array adds no filter.
- `softDelete` reads the `deleted` filter key (`only` / `exclude` / `include`). The repository sets no default, so an internal read that omits `deleted` sees every row.
- `presence` uses `null` for "unset", which matches both missing and explicitly null fields.
- The regex helpers escape input. `arrayRegex` uses `toSearchPattern`, which also strips control characters (a NUL would otherwise cause a 500).
- `ranges` and `dateRanges` allow one-sided bounds. Non-numeric or unparseable bounds are dropped.
- `buildWhere` takes the filter bag as `object` and casts internally, because generated request DTOs are interfaces with no implicit index signature.
- `toObjectId` throws deliberately. An aggregation `$match` doesn't cast the way `find()` does, so a raw string would silently match nothing.
