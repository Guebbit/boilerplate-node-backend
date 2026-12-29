---
source: src/infrastructure/persistence/serialize.ts
source_sha256: 5e8be8a8d542592dcce8c17f80b4e91830c17091b5091f69ed07c4a229e482ad
context_sha256: 98080a6d986e6a697eba1aff879d5ec2902de171b21d90232187592f1a3b998a
generated_at: 2026-12-29T06:11:06.879668+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/serialize.ts

## Purpose
Single place where a stored document becomes its wire payload: `_id` → `id`, `__v` dropped, and only what `openapi.yaml` declares. It serves two paths with one function: Mongoose `toJSON` (which already handles `id`/`__v`) and the raw BSON from `.lean()`/`.aggregate()` (which needs all steps done by hand).

## Key elements
- **`SerializeTransform`** – type: mutates a plain object into its wire shape and returns it.
- **`SerializeOptions`** – per-model customization:
  - `dropId`: delete `_id` instead of renaming it (for collections with no addressable endpoint, e.g. the audit trail).
  - `omit`: top-level keys to strip, such as secrets.
  - `after`: hook for model-specific normalization or derived fields.
  - `virtuals`: whether `toJSON` includes virtuals (default `true`).
  - `currency`: function that picks the currency used to pad money fields. It defaults to the document's own `currency`.
- **`applySerialization(schema, options)`** – the main export. It builds the transform, registers it via `schema.set('toJSON', …)`, and returns the transform so the model can export it for the lean/aggregate path.
- **Transform steps, in order:**
  1. Rename or drop `_id`.
  2. Delete `__v`.
  3. `stringifyDecimals`.
  4. `carryVersion`, then delete the `EDIT_REVISION` key.
  5. Strip the `omit` keys.
  6. Run `after`.
  7. `padMoneyPaths` to the currency's places, only if the schema has money paths and the resolved currency is a string.
- **`textifyDatesAndIds`** (internal) – recursively converts `Date`s to ISO text and `ObjectId`s to hex text, in place. It walks only plain objects and arrays.
- **`isObjectId`** (internal) – detects an ObjectId by its `_bsontype` tag instead of `instanceof`.

## Relationships
- `versioning.ts` supplies `carryVersion`. The edit counter rides beside the object so controllers can derive the `ETag`.
- `revision-plugin.ts` supplies `EDIT_REVISION`, which is copied from the document into the serialized object, then removed from the wire output.
- `decimal-field.ts` supplies `stringifyDecimals`, which turns Decimal128 values into decimal text.
- `money-field.ts` supplies `moneyPathsOf`, `padMoneyPaths` and `MoneyWalkableSchema`. The `SerializableSchema` interface extends `MoneyWalkableSchema`.
- `create-repository.ts` has a `normalize` function that applies the exported transform to lean/aggregate results.
- The module `model.ts` files (account, api-keys, audit-logs, locales, notes, personal-tokens, users, webhooks) are the callers. They call `applySerialization` on their schemas and export the returned transform.

## Notes
- It is deliberately not a `schema.plugin()`, because a plugin's return value is discarded and the transform has to be returned.
- `SerializableSchema` is a structural type requiring only `set('toJSON', …)`. A generic `Schema` type can't be used as the parameter type because it carries the document type.
- Only the `toJSON` path runs `textifyDatesAndIds`, and it runs after the model's `after` step, which may still need real `Date`s (for example to cut a business day). The lean/list path keeps its `Date` objects because its readers call `getTime()`.
- Money padding runs last so `after` sees exact text and anything it adds is also padded.
- `types.isDate` is used so that `Date`s from another realm (such as jest's sandbox) still match.
- In `toJSON`, `versionKey: false` removes the counter from the serialized object, so the revision is read from the document and re-attached before the transform runs.
