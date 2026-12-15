---
source: tests/support/schema.ts
source_sha256: 7882c230c1ab3f7218c3464b7edce96726a944087b5a5349e2b0544237d37cec
context_sha256: e07657e98f2694b08059a35aa0135d80fa2afcc795f5a3ed824deca55ee4df03
generated_at: 2026-12-14T13:30:39.078274+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/schema.ts

## Purpose
Test helpers that read a Mongoose schema's contract directly from the schema object, with no database. They let unit tests assert things that integration tests can't see: `required` flags, `_id: false` on subdocuments, index names, directions and options, and `timestamps`. Dropping or changing any of these doesn't alter a valid document's shape, so they would otherwise survive as mutants.

## Key elements
- `IntrospectableSchema`: a minimal structural interface (`path()`, `indexes()`, `paths`, `options`). It is used instead of Mongoose's `Schema` because that type has many generics, and a concretely parameterised schema isn't assignable to a differently parameterised one. Any Mongoose schema satisfies it.
- `pathNames(schema)`: all path names, sorted. This includes Mongoose-added paths such as `_id`, `__v` and timestamps.
- `requiredPaths(schema)`: the sorted paths with `isRequired`. Tests are meant to assert it as a full set, so adding a `required` also fails.
- `indexSpecs(schema)`: sorted strings of the form `name: field+1, field-1`. They keep the direction and the name.
- `indexBehaviour(schema)`: a map of index name to its options, minus `name`. Examples are unique, sparse and TTL.
- `indexOptionSpecs(schema)`: the same options rendered as sorted `name: key=value, ...` strings, or `(none)` when an index has no options. This avoids object literals keyed by index names, which break the project's naming-convention lint rule.
- `pathOptions(schema, path)`: the raw options a path was declared with (`min`, `max`, `trim`, and so on), or `{}`.
- `defaultOf(schema, path)`: the declared `default`. Function defaults are called.
- `enumOf(schema, path)`: the `enumValues` of a path, or `undefined`.
- `subSchema(schema, path)`: the nested schema of an embedded array or subdocument path. It throws, listing the paths that do have one, if the path has none.
- `optionsOf(schema)`: the schema's `options` object (`timestamps`, `_id`, `collection`, ...), widened to `Record<string, unknown>`.
- `typeOf(schema, path)`: the Mongoose type name (`instance`) of a path.

## Relationships
- The per-module `schema-contract.test.ts` suites import these helpers to pin each model's contract. These are the suites for account, api-keys, audit-logs, locales, notes, users and webhooks.
- `src/modules/account/tests/unit/auth-schemas.test.ts` is also a graph neighbor of this file.
- `tests/support/response-contract.ts` is a sibling support module in the same folder.

## Notes
- Index names are derived the way Mongoose does at build time. A declared `name` wins. Otherwise the name is `field_direction` joined with `_`, so a path-level `unique: true` gets its real name.
- `indexSpecs` renders direction `1` as `+1` and any other direction as its raw string.
- `indexes()` and `options` are typed loosely on purpose. Each reader narrows them once internally, which avoids the double-cast pattern the project's lint rule bans.
- The listed example schema names (orders, products) in the comments are illustrative.
