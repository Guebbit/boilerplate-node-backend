---
source: src/infrastructure/persistence/create-repository.ts
source_sha256: fc2bf7d52533da03a4b273b66c5626243c127feb1ce56c2846f25c4ce617ea9d
context_sha256: 486b306854172e1d4df927d1e436abd23dda40161bc757f0313be9cde1079978
generated_at: 2026-12-29T05:21:28.730767+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/create-repository.ts

## Purpose
The generic repository factory that every module's `repository.ts` builds on. It provides CRUD plus search against a Mongoose model and a declared `SearchSpec`. Modules don't hand-roll `$regex`/`$elemMatch`/`ObjectId` conversion or the lean→normalized mapping. A module spreads the factory result into its own repository object instead of using `extends` or protected hooks. A module that can't honour part of the contract can then narrow its own type.

## Key elements
- **`createRepository`**: the factory itself. It takes the model's configuration and a `SearchSpec`, and has a `TWire` type parameter for the wire shape. Its full body is not shown in the visible portion of the file.
- **`SearchSpec`**: declares what a collection can be filtered and sorted by. Filter key → Mongo path maps:
  - `objectIds`, `exact`, `booleans`, `regex`, `arrayRegex`, `presence`
  - `text`: a list of paths searched together
  - `sortable`
  - `ranges` (numeric) and `dateRanges` (instants), each with `min`/`max` filter keys
  - `softDelete`: the stamp path, read from the `deleted` filter as `only`, `exclude`, or `include`/absent
- **`buildWhere(filters, spec)`**: compiles a filter bag into a Mongo query. Blank, empty or nullish values are skipped.
  - `objectIds` accepts an array (`$in`) or a scalar.
  - Booleans must already be real booleans.
  - `presence` maps `true` to `$ne: null` and `false` to `null`.
  - The regex helpers escape input. `arrayRegex` uses `toSearchPattern`, which also strips control characters.
  - Range bounds that are NaN or unparseable are dropped, and one-sided ranges are allowed.
  - It is exposed as a bound `buildWhere` on the factory result, so a repository with an aggregation can build a `$match` from the same rules.
- **`Lean<TDocument>`**: the `.lean()` result type. It has no `Document` machinery and no `id` virtual, and `_id` is restored explicitly.
- **`Wire<TDocument>`**: `Lean` minus `_id` plus a string `id`. A repository whose transform differs composes its own `TWire`.
- **`FindAllOptions`**: `sort`, `collation`, `skip` and `limit`. `limit` defaults to `FIND_ALL_LIMIT` (1000), a backstop against unbounded scans, not a page size.
- **`PaginatedResult<TWire>`**: `{ items, meta }`.
- **`toObjectId(value)`**: coerces to `Types.ObjectId`. It throws on a malformed id, so an aggregation `$match` can't silently return no results.
- **`isObjectIdString(id)`**: a type guard that is true only for a string of exactly 24 hex characters, in either case. It uses Mongoose `isObjectIdOrHexString`.
- **`toStoredId(id)`**: lower-cases a valid id and returns any other text unchanged.

## Relationships
- Imports pagination, filter and sort helpers from `./search`: `normalizePagination`, `buildPaginatedMeta`, `addTextFilter`, `addRegexFilter`, `toSearchPattern`, `DEFAULT_SORT`, `withTiebreaker`, `sortCollation`, `sortOf`, `SORT_COLLATION` and `PaginatedMeta`.
- Imports `checkedDelete`, `fencedSave` and `DeleteOutcome` from `./versioning`. These are used for delete and save operations.
- Imports the `SerializeTransform` type from `./serialize`.
- `src/modules/notes/repository.ts` is a consumer. Its repository is built on this factory, and `notes/services/crud.ts` and `notes/services/personal-data.ts` work against that repository.
- The persistence integration tests (`find-all-cap`, `find-by-id-raw`, `search-collation`) cover this file's behavior.

## Notes
- The filter bag is typed `object`, not `Record<string, unknown>`. Generated request DTOs are interfaces with no implicit index signature, so one cast is confined inside `buildWhere`.
- `softDelete` has no default here. The HTTP contract owns `exclude`, so an internal read that omits `deleted` sees every row.
- `booleans` and `presence` do not coerce strings. Controllers must decode first, because `?active=false` arrives as the truthy string `'false'`.
- `isObjectIdString` is documented as the single id check in the codebase. It is stricter than Mongoose `isValid`, which accepts 12-character strings and numbers.
