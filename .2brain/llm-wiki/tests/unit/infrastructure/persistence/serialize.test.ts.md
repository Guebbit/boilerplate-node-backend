---
source: tests/unit/infrastructure/persistence/serialize.test.ts
source_sha256: b984abf6e612c42f58038dc305fac75cb755f51b6cc50761ac99f06ee15ae1cd
context_sha256: e8d0ffa6842d1226851cc21f32ccc87f304d00018a3a045d5530a1c6618e68be
generated_at: 2026-12-14T13:56:39.971038+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/serialize.test.ts

## Purpose
Unit tests for `applySerialization` from `@infrastructure/persistence/serialize`. They check how value types (dates and ObjectIds) are converted at the two boundaries between a stored document and its consumers. The `toJSON` path produces text for presenters, and the lean path keeps real `Date` objects for readers. The header comment says the universal key guarantees are covered by a separate property test, not this file.

## Key elements
- `buildSchema()` builds a Mongoose schema with `happenedAt`, `owner`, `releaseDate`, a `nested` sub-record and an `entries` array. The last two each hold a date (`at`) and an id (`by`). It calls `applySerialization(schema, { after })` and returns `{ schema, transform }`.
- The `after` hook in the fixture replaces a real `releaseDate` Date with a `YYYY-MM-DD` string (`toISOString().slice(0, 10)`). It stands in for a model step that cuts a business day.
- `AT` is the fixed date `2026-11-17T10:20:30.000Z`. `OWNER` is the fixed ObjectId `64b7f0c2a1b2c3d4e5f60718`.
- **toJSON door tests:**
  - Dates and ids become ISO and hex strings at the top level, in a nested object and inside an array.
  - The `after` hook still receives a real `Date`, so `releaseDate` serializes as `'2026-11-17'`.
- **Lean door test:** the returned `transform` is called on a plain object. `happenedAt` stays a `Date` instance, and `nested` equals `{ at: AT }`.

## Relationships
- It imports and exercises only `applySerialization` from `src/infrastructure/persistence/serialize.ts`, using the `@infrastructure` path alias. It uses real Mongoose `Schema`, `model` and `Types`, with no mocks.

## Notes
- Each toJSON test registers its model under a distinct name (`SerializeProbe`, `SerializeProbeShopDay`). Mongoose throws on re-registering a model name, so new tests need unique names.
- The `after` hook runs before dates are stringified. That ordering is what the business-day test relies on.
