---
source: src/infrastructure/persistence/create-repository.ts
source_sha256: fc2bf7d52533da03a4b273b66c5626243c127feb1ce56c2846f25c4ce617ea9d
context_sha256: d437e6c83df327703c0b0e6162358d362a26e3af2318d9d773468986606601d1
generated_at: 2026-12-29T06:10:09.525868+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/create-repository.ts

## Purpose
The generic repository factory that every module's `repository.ts` builds on. It provides CRUD plus search against a Mongoose model and a declared `SearchSpec`. Modules therefore don't hand-write `$regex`/`$elemMatch`/`ObjectId` conversion or the lean→normalized mapping. A module spreads the factory's result into its own repository object. It does not use `extends` or protected hooks, so a module that can't honour part of the contract narrows its own type instead.

## Key elements
- **`createRepository`**: the factory (its config and body are past the visible part of the file). It takes a `TWire` type parameter and a `transform`. The doc comments say the result exposes a bound `buildWhere`.
- **`Lean<TDocument>`**: the type of a `.lean()` result. It keeps the document's own fields and `_id`, and drops `Document` machinery and the `id` virtual.
- **`Wire<TDocument>`**: the default wire shape, which is `Lean` with `_id` replaced by a string `id`. Repositories that omit or derive fields compose their own `TWire`.
- **`FindAllOptions`**: `sort`, `collation`, `skip` and `limit`. `limit` defaults to an internal `FIND_ALL_LIMIT` of 1000, a backstop against unbounded scans. Paging goes through `search`.
- **`SearchSpec`**: the per-collection declaration of what can be filtered or sorted. Each filter key maps to a Mongo path, in these groups:
  - `objectIds`, `exact`, `booleans`, `presence`
  - `regex`, `arrayRegex`, `text`
  - `ranges`, `dateRanges`
  - `softDelete`
  - `sortable`
- **`buildWhere(filters, spec)`**: compiles a filter bag into a Mongo query. It is internal, but is also reachable through the factory result so aggregations can build a `$match` from the same rules.
- **`PaginatedResult<TWire>`**: `{ items, meta }`, where `meta` is `PaginatedMeta`.
- **`toObjectId(value)`**: coerces a value to an `ObjectId` and throws on a malformed id.
- **`isObjectIdString(id)`**: a type guard that accepts exactly 24 hex characters in either case. It is documented as the codebase's single id check.
- **`toStoredId(id)`**: lower-cases a valid id and returns any other text unchanged.

## Relationships
- **`search.ts`**: supplies pagination (`normalizePagination`, `buildPaginatedMeta`), filter helpers (`addTextFilter`, `addRegexFilter`, `toSearchPattern`), and sort helpers (`DEFAULT_SORT`, `withTiebreaker`, `sortCollation`, `sortOf`, `SORT_COLLATION`).
- **`versioning.ts`**: supplies `checkedDelete`, `fencedSave` and `DeleteOutcome`.
- **`serialize.ts`**: supplies the `SerializeTransform` type.
- **Module repositories** (`account`, `api-keys`, `audit-logs`, `locales`): build on this factory. They are listed as graph neighbors, but the visible content doesn't show how they call it.
- **`ids.ts`, `idempotency.ts`, `kernel/access/query.ts`, `image-writeback.ts`, `translatable-columns.ts`, `scripts/mutation/ci/cli.ts`, the audit-logs service and its integration test**: neighbors in the dependency graph. The visible part of the file doesn't show how they interact with it.

## Notes
- Empty, blank or nullish filter values are skipped. `?text=` means no filter.
- `booleans` and `presence` values must already be real booleans. Controllers decode them first, because `?active=false` arrives as the truthy string `'false'`. Non-boolean values are ignored.
- `objectIds` accepts an array (`$in`) or a scalar. A malformed id throws instead of returning an empty page. An empty array adds no filter.
- `presence` matches `null`, which covers both missing and explicitly null fields.
- `softDelete` reads the filter key `deleted`: `only` keeps stamped rows and `exclude` keeps live ones. `include` or an absent key adds no clause. There is no default, so internal reads that omit it see every row.
- `arrayRegex` uses `toSearchPattern`, which also strips control characters. `regex` goes through `addRegexFilter`. Both escape input to avoid ReDoS.
- `ranges` and `dateRanges` take one-sided bounds. Non-numeric or unparseable bounds are dropped.
- `buildWhere` takes the filter bag as `object` so generated request DTO interfaces don't need casts.
