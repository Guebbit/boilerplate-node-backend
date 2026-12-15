---
source: src/infrastructure/persistence/serialize.ts
source_sha256: 6976b5e021fda2dbc864f8b7ef3b7b5c2cff929b2ac26dcce52ded4158600cca
context_sha256: 8e216a7d09b6e24a93e4dfc5280113314ad0197b6d4bbacc6753c2c7cadbc4a3
generated_at: 2026-12-14T10:53:57.438848+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/serialize.ts

## Purpose
Single place where a stored document becomes a wire payload: `_id` → `id`, `__v` dropped, and only contract-declared fields remain. It serves two paths with one function: Mongoose `toJSON` (which already supplies `id` and drops `__v`) and the `.lean()`/`.aggregate()` path, which returns raw BSON and needs every step done by hand.

## Key elements
- **`SerializeTransform`** — type: mutates a plain object into its wire shape and returns it.
- **`SerializeOptions`** — per-model customization:
  - `dropId`: delete `_id` instead of renaming it (for collections with no addressable endpoint, e.g. the audit trail).
  - `omit`: top-level keys stripped after the shared steps.
  - `after`: hook for model-specific normalization, derived fields or formats.
  - `virtuals`: whether `toJSON` includes virtuals (default `true`).
  - `currency`: function returning the currency used to pad money fields (default: the document's own `currency`).
- **`applySerialization(schema, options?)`** — builds the transform, registers it via `schema.set('toJSON', …)` (with `versionKey: false`), and returns the transform so the model can export it for the lean/aggregate path. The transform runs these steps, in order:
  1. Rename or drop `_id`.
  2. Delete `__v`.
  3. `stringifyDecimals`.
  4. `carryVersion`, then delete the `EDIT_REVISION` property.
  5. Strip `omit` keys.
  6. Run `after`.
  7. `padMoneyPaths` for the schema's money paths, only if the priced currency is a string.
- **`textifyDatesAndIds`** (internal) — walks plain objects and arrays in place, converting `Date` to ISO text and `ObjectId` to hex text. Buffers and other non-plain objects are skipped.
- **`isObjectId`** (internal) — detects an ObjectId by its `_bsontype` tag rather than `instanceof`.

## Relationships
- **`money-field.ts`** — supplies `moneyPathsOf`, `padMoneyPaths`, `stringifyDecimals` and the `MoneyWalkableSchema` type that `SerializableSchema` extends.
- **`versioning.ts`** — `carryVersion` moves the edit counter beside the serialized object so the item and update controllers can derive the `ETag`.
- **`revision-plugin.ts`** — provides `EDIT_REVISION`, which is read from the document in `toJSON` and removed from the final wire shape.
- **`create-repository.ts`** — its `normalize` handles the lean/aggregate path (per the module doc), which uses the exported transform.
- **Model files** (`account`, `api-keys`, `audit-logs`, `locales`, `notes`, `users`, `webhooks`) — the module doc says two callers use this; these model files are graph neighbors, and each presumably calls `applySerialization` and exports the returned transform. The file itself doesn't show them.
- **Tests** — `tests/cross-cutting/serialize.property.test.ts` and `tests/integration/persistence/money-field.test.ts` are neighbors that cover this behavior.

## Notes
- It is deliberately not a `schema.plugin()`, because a plugin's return value is discarded and the transform must be returned for the lean path.
- `SerializableSchema` is typed structurally (only `set('toJSON', …)`) because `Schema`'s document-type generics can't be named as a single parameter type for all models.
- `textifyDatesAndIds` runs only on the `toJSON` path, after the model's `after` hook, which may still need real `Date` objects (e.g. to compute a business day). The lean/list path keeps its `Date` objects because its readers call `getTime()`.
- Because `versionKey: false` removes the counter from the serialized output, the `toJSON` transform re-reads `EDIT_REVISION` from the document and copies it onto the output before running the shared transform.
- Money padding is deliberately last, so `after` sees exact text and anything it adds is still padded.
- Date detection uses `util.types.isDate`, so Dates from another realm (e.g. jest's sandbox) still match.
