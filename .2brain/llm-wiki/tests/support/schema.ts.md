---
source: tests/support/schema.ts
source_sha256: 7882c230c1ab3f7218c3464b7edce96726a944087b5a5349e2b0544237d37cec
context_sha256: 7a29ed877fd669e22f1404c6946926ac3083d0e7ad80995a61469a0c1eb9f243
generated_at: 2026-12-14T08:50:45.786625+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/schema.ts

## Purpose
Test helpers that read a Mongoose schema's contract (required paths, indexes, defaults, enums, nested schemas, options) directly off the schema object, with no database. They let unit tests catch schema changes that integration tests miss. Examples are a dropped `required`, a lost `_id: false`, an altered index, or removed `timestamps`. All of these leave a valid document's shape unchanged.

## Key elements
- `IntrospectableSchema`: a structural interface (`path()`, `indexes()`, `paths`, `options`) used in place of Mongoose's generic `Schema`. This avoids assignability problems with its many generic parameters. Members are deliberately loosely typed.
- `pathNames(schema)`: all path names, sorted. This includes Mongoose-added ones such as `_id`, `__v` and timestamps.
- `requiredPaths(schema)`: sorted paths with `isRequired`. Intended to be asserted as a whole set, so additions fail as well as removals.
- `indexSpecs(schema)`: sorted `name: field+1, field-1` strings. Direction and name are both preserved.
- `indexBehaviour(schema)`: a map of index name to its non-name options (unique, sparse, TTL, ...).
- `indexOptionSpecs(schema)`: sorted `name: key=value, ...` strings, with `(none)` for an index without options. The string form avoids index names as object keys, which would trip the naming-convention lint rule.
- `pathOptions(schema, path)`: the raw options a path was declared with (`min`, `max`, `trim`, ...), or `{}`.
- `defaultOf(schema, path)`: the declared `default`. Function defaults are called.
- `enumOf(schema, path)`: the `enumValues` of a path, or `undefined`.
- `subSchema(schema, path)`: the nested schema of an embedded array or subdocument path. It throws, listing the paths that do have one, if the path has none.
- `optionsOf(schema)`: the schema's own options (`timestamps`, `_id`, `collection`, ...), cast to `Record<string, unknown>`.
- `typeOf(schema, path)`: Mongoose's type name for a path (`String`, `ObjectId`, `Array`, ...).

## Relationships
- `src/modules/notes/tests/unit/schema-contract.test.ts` is the neighbor that applies these readers to a module's schema in a unit test.
- `tests/support/response-contract.ts` sits alongside it in `tests/support`. The file content shows no direct import or call between the two.

## Notes
- The internal `indexName` helper derives a name for path-level indexes such as `unique: true`. It builds `field_direction` joined by `_`, matching what Mongoose generates at build time. This means tests assert the name the database will actually use.
- `indexes()` is read before any index is built.
- The readers cast to a local `SchemaPath` shape internally. This avoids the double casts that the project's `no-restricted-syntax` lint rule bans.
- Missing paths yield `undefined`, `{}` or `false`-ish results instead of throwing. Only `subSchema` throws.
