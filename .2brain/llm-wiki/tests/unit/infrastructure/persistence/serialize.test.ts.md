---
source: tests/unit/infrastructure/persistence/serialize.test.ts
source_sha256: b984abf6e612c42f58038dc305fac75cb755f51b6cc50761ac99f06ee15ae1cd
context_sha256: e8d0ffa6842d1226851cc21f32ccc87f304d00018a3a045d5530a1c6618e68be
generated_at: 2026-12-14T09:12:44.396658+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/serialize.test.ts

## Purpose
Unit tests for `applySerialization`, covering how value types (dates and ObjectIds) are converted at the border between a stored Mongoose document and a wire payload. It checks the `toJSON` door (dates and ids become text) and the lean door (dates stay `Date` objects). Universal key guarantees are explicitly left to a separate property test.

## Key elements
- `buildSchema()` — builds a Mongoose schema with `happenedAt`, `owner`, `releaseDate`, a `nested` sub-record and an `entries` array, then calls `applySerialization` on it with an `after` hook. Returns `{ schema, transform }`.
- `after` hook (in the fixture) — stands in for a model-level step: if `releaseDate` is still a `Date`, it rewrites it to a `YYYY-MM-DD` string.
- `AT` / `OWNER` — the fixed date (`2026-11-17T10:20:30.000Z`) and ObjectId (`64b7f0c2a1b2c3d4e5f60718`) used in every fixture.
- `toJSON door` tests:
  - A date and an id become strings at the top level, in the nested sub-record, and inside array entries.
  - The `after` hook still sees a real `Date`, so `releaseDate` comes out as `2026-11-17`.
- `lean door` test — calling the returned `transform` on a plain object leaves `happenedAt` as a `Date` instance and keeps `nested` equal to `{ at: AT }`.

## Relationships
- Tests `applySerialization` from `src/infrastructure/persistence/serialize.ts` (imported via the `@infrastructure/persistence/serialize` alias). It uses both of its outputs: the schema-level `toJSON` behavior and the returned lean `transform` function.

## Notes
- Each `toJSON` test registers its model under a different name (`SerializeProbe`, `SerializeProbeShopDay`), because Mongoose rejects duplicate model names. Reuse of a name in a new test would need a new one.
- The `after` hook receives the serialized object before the final conversion to text. That is why a model step can still call `toISOString()` on `releaseDate`.
