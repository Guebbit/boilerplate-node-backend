---
source: tests/support/schema.ts
source_sha256: 7882c230c1ab3f7218c3464b7edce96726a944087b5a5349e2b0544237d37cec
context_sha256: c9d884cf7d1317a9147d314219305f6b7402bbf5384a57ee95abb21277efa806
generated_at: 2026-12-29T06:45:12.328723+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/schema.ts

## Purpose
Test helpers that read a Mongoose schema's contract (required paths, indexes, defaults, enums, options, sub-schemas) straight off the schema object, with no database. They let unit tests pin down schema declarations whose silent changes (a dropped `required`, lost `_id: false`, a changed index, removed `timestamps`) integration tests can't see.

## Key elements
- `IntrospectableSchema`: a structural interface (`path()`, `indexes()`, `paths`, `options`) that every helper accepts instead of Mongoose's `Schema`. This avoids the assignability problems caused by `Schema`'s many generic parameters.
- `pathNames(schema)`: sorted list of all paths, including those Mongoose adds (`_id`, `__v`, timestamps).
- `requiredPaths(schema)`: sorted paths with `isRequired`, meant to be asserted as a whole set.
- `indexSpecs(schema)`: sorted `name: field+1, field-1` strings. Both direction and name are kept.
- `indexBehaviour(schema)`: map of index name to its non-name options (unique, sparse, TTL).
- `indexOptionSpecs(schema)`: the same options as sorted `name: key=value, …` strings, or `(none)`. Tests can then state the whole set without index names as object keys, which would trip the naming-convention lint rule.
- `pathOptions(schema, path)`: the raw options a path was declared with (`min`, `max`, `trim`, and so on), or `{}`.
- `defaultOf(schema, path)`: the declared `default`. Function defaults are called.
- `enumOf(schema, path)`: the path's `enumValues`, or `undefined`.
- `subSchema(schema, path)`: the nested schema of an embedded array or subdocument path. It throws, listing the paths that do have one, if there is none.
- `optionsOf(schema)`: the schema's own options (`timestamps`, `_id`, `collection`), widened to a `Record`.
- `typeOf(schema, path)`: the Mongoose type name (`instance`) of a path.

## Relationships
- Used by the per-module `schema-contract.test.ts` suites in account, api-keys, audit-logs, locales, notes, personal-tokens, users and webhooks. These assert each module's model schema with these readers.
- `src/modules/account/tests/unit/auth-schemas.test.ts` also depends on it.
- `tests/support/response-contract.ts` is a sibling support module in the dependency graph. This file's content shows no direct interaction with it.

## Notes
- Index names are derived the way Mongoose does it when none is declared: `field_direction` joined by `_`. Tests therefore see the name the database will actually use.
- `indexSpecs` renders direction `1` as `+1` and any other direction as its raw string.
- The helpers cast `schema.path()` results to a minimal local `SchemaPath` shape. The casts are centralized here to avoid double casts in tests, which the project's `no-restricted-syntax` rule bans.
- Several helpers use `toSorted()`, so the output order is deterministic and tests can compare it directly.
