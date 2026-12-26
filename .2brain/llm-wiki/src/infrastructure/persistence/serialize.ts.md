---
source: src/infrastructure/persistence/serialize.ts
source_sha256: 6976b5e021fda2dbc864f8b7ef3b7b5c2cff929b2ac26dcce52ded4158600cca
context_sha256: db3ad25359f55835721bc485a9a6e5fcea4e4c189266f2c9ff1f4e876ccc68b6
generated_at: 2026-12-24T23:46:18.663703+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/serialize.ts

## Purpose
Single place where a stored document becomes a wire payload: `_id` becomes `id`, `__v` is dropped, and only contract-declared shape remains. It serves two paths: Mongoose `toJSON` (which already supplies `id` and drops `__v`) and the raw `.lean()`/`.aggregate()` path, which needs all steps done by hand. Both use the same transform.

## Key elements
- **`SerializeTransform`**: type for a function that mutates a plain object into its wire shape and returns it.
- **`SerializeOptions`**: per-model customization.
  - `dropId`: delete `_id` instead of renaming it. Meant for collections with no addressable endpoint, such as the audit trail.
  - `omit`: top-level keys to strip, such as secrets or fields the contract omits.
  - `after`: hook for model-specific normalization, derived fields or formats.
  - `virtuals`: whether `toJSON` includes virtuals (default `true`).
  - `currency`: function giving the currency used to pad money fields. It defaults to the document's own `currency`.
- **`applySerialization(schema, options)`**: builds the transform, registers it with `schema.set('toJSON', …)` (with `versionKey: false`), and returns the transform so the model can export it for the lean/aggregate path.
- **`textifyDatesAndIds`** (internal): walks plain objects and arrays in place. It turns `Date`s into ISO text (`toJSON`) and `ObjectId`s into hex text. It uses `types.isDate` and a `_bsontype` tag check, so values from another realm or another BSON copy still match. It skips Buffers and other non-plain objects.

## Transform order
1. Drop `_id`, or rename it to `id` via `String()`.
2. Delete `__v`.
3. `stringifyDecimals` (Decimal128 to decimal text).
4. `carryVersion(serialized, serialized)`, then delete the `EDIT_REVISION` property.
5. Strip the `omit` keys.
6. Run `after`.
7. Pad money paths to the currency's places, if the schema has money paths and the currency resolves to a string.

## Relationships
- **`versioning.ts`**: supplies `carryVersion`, which keeps the edit counter alongside the object so item and update controllers can still derive the `ETag`.
- **`revision-plugin.ts`**: supplies `EDIT_REVISION`. In the `toJSON` transform, the counter is re-added from the document, because `versionKey: false` has already removed it. It is deleted again from the output inside the transform.
- **`money-field.ts`**: supplies `moneyPathsOf`, `padMoneyPaths`, `stringifyDecimals` and the `MoneyWalkableSchema` type, which `SerializableSchema` extends.
- **`create-repository.ts`**: its `normalize` does the by-hand lean/aggregate normalization that this module's exported transform serves.
- **Model files** (`account`, `api-keys`, `audit-logs`, `locales`, `notes`, `personal-tokens`, `users`, `webhooks`): the modules that call `applySerialization` and export the returned transform.
- **`tests/cross-cutting/serialize.property.test.ts`**: property tests for this serialization.
- **`job-store.ts`, `src/kernel/outbox.ts`**: neighbors in the dependency graph. No direct interaction is visible in this file.

## Notes
- `applySerialization` is deliberately not a `schema.plugin()`. A plugin's return value is discarded, and the transform has to be returned for the lean path.
- `SerializableSchema` only requires `set('toJSON', …)`, because `Schema<Doc>` generics would otherwise restrict the parameter to a single model.
- `textifyDatesAndIds` runs only on the `toJSON` path, after the model's `after` step. `after` may still need real `Date`s, for example to cut a business day. The lean/list path keeps its `Date` objects because its readers call `getTime()`.
- Money padding runs last, so `after` sees exact text and nothing it adds escapes the currency's places.
- The transform mutates its input in place.
