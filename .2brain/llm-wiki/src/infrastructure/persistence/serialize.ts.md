---
source: src/infrastructure/persistence/serialize.ts
source_sha256: 5e8be8a8d542592dcce8c17f80b4e91830c17091b5091f69ed07c4a229e482ad
context_sha256: 5929486c26b0e6d57408185149c8c2975e3cb6262096ed2b388eaf41b62d4aad
generated_at: 2026-12-29T05:22:12.871147+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/serialize.ts

## Purpose
Single place where a stored document becomes a wire payload: `_id` is renamed to `id`, `__v` is dropped, and only contract-declared shape remains. It serves two paths with one function: Mongoose `toJSON` (which already supplies `id` and drops `__v`) and the `.lean()`/`.aggregate()` path, where raw BSON needs all steps applied by hand.

## Key elements
- `applySerialization(schema, options?)` — builds a model's transform, registers it via `schema.set('toJSON', …)`, and returns the transform so the model can export it for the lean/aggregate path.
- `SerializeTransform` — type: mutates a plain object into its wire shape and returns it.
- `SerializeOptions`:
  - `dropId` — delete `_id` instead of renaming it (for collections with no addressable endpoint; the audit trail is the named example).
  - `omit` — top-level keys to strip.
  - `after` — model-specific hook for nested normalization, derived fields, formats.
  - `virtuals` — whether `toJSON` includes virtuals (default `true`).
  - `currency` — resolves the currency used to pad money fields (default: the document's own `currency`).
- `SerializableSchema` (internal) — structural type requiring only `set('toJSON', …)` plus what money-path discovery needs, because `Schema`'s generics can't be used as a parameter type here.
- `isObjectId` (internal) — detects ObjectIds by `_bsontype` tag rather than `instanceof`.
- `textifyDatesAndIds` (internal) — recursively converts `Date` to ISO text (`toJSON`) and `ObjectId` to hex, in place. Only walks plain objects and arrays.

## Relationships
- `versioning.ts` — `carryVersion` moves the edit counter beside the object so item/update controllers can still derive the `ETag`.
- `revision-plugin.ts` — supplies `EDIT_REVISION`, which is read off the document in `toJSON`, carried through, and then deleted from the output.
- `decimal-field.ts` — `stringifyDecimals` converts stored Decimal128 amounts to decimal text.
- `money-field.ts` — `moneyPathsOf` and `padMoneyPaths` (and the `MoneyWalkableSchema` type) find money fields and pad them to the currency's places.
- `create-repository.ts` — its `normalize` is the lean/aggregate caller of the returned transform.
- Other neighbors (`job-store.ts`, `kernel/outbox.ts`, `modules/notes/model.ts`) and the tests aren't referenced in this file's code. The tests cover its behavior.

## Notes
- Transform step order: `_id` handling, `__v` removal, `stringifyDecimals`, `carryVersion`, `EDIT_REVISION` deletion, `omit`, `after`, then money padding last. Padding runs last so `after` sees exact text and nothing it adds escapes the currency's places.
- Money padding only runs if the schema has money paths and the resolved currency is a string.
- `textifyDatesAndIds` runs only on the `toJSON` path, after the model's own transform, because `after` steps may still need real `Date`s (e.g. to derive a business day). The lean/list path keeps its `Date` objects because its readers call `getTime()` on them.
- `Date` detection uses `util.types.isDate`, so cross-realm dates (e.g. Jest's sandbox) still match.
- `versionKey: false` already strips the counter from the serialized output, so the `toJSON` transform re-reads the edit revision from the document and copies it onto the output before the shared transform runs.
- This is deliberately a plain function rather than a `schema.plugin()`, because a plugin's return value is discarded and the transform must be returned.
