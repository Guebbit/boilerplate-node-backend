---
source: src/infrastructure/persistence/serialize.ts
source_sha256: 6976b5e021fda2dbc864f8b7ef3b7b5c2cff929b2ac26dcce52ded4158600cca
context_sha256: 597c097994b2d4a1ed050620e13d2414e6559182ed0e7dc75bdbec78d58c03cb
generated_at: 2026-12-14T08:02:25.283748+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/serialize.ts

## Purpose
Single place where a stored document becomes a wire payload: `_id` → `id`, `__v` dropped, Decimal128 amounts turned into text, and nothing beyond what the API contract declares. Mongoose's `toJSON` handles some of this itself, but `.lean()`/`.aggregate()` results are raw BSON that need every step by hand, so one transform serves both paths.

## Key elements
- **`applySerialization(schema, options?)`** — builds a model's transform, registers it as the schema's `toJSON` (via `schema.set`), and returns the transform so the model can export it for the lean/aggregate path. It is deliberately not a `schema.plugin()`, because a plugin's return value is discarded.
- **`SerializeTransform`** — type: mutates a plain object into its wire shape and returns it.
- **`SerializeOptions`** — per-model customization:
  - `dropId`: delete `_id` instead of renaming it. For collections with no addressable endpoint (the audit trail).
  - `omit`: top-level keys stripped after the shared steps.
  - `after`: a hook for extra model-specific normalization or derived fields.
  - `virtuals`: whether `toJSON` includes virtuals (default `true`).
  - `currency`: picks the currency used to pad money fields. Default is the document's own `currency`.
- **Transform order:**
  1. Rename or drop `_id`, and delete `__v`.
  2. `stringifyDecimals`.
  3. `carryVersion`, then delete the `EDIT_REVISION` key.
  4. Strip `omit` keys.
  5. Run `after`.
  6. `padMoneyPaths`, only if the schema has money paths and the resolved currency is a string.
- **`textifyDatesAndIds`** (internal) — recursively converts `Date` to ISO text and `ObjectId` to hex text, in place. It walks only arrays and plain objects.
- **`isObjectId`** (internal) — detects an ObjectId by its `_bsontype` tag rather than `instanceof`.
- **`SerializableSchema`** (internal) — structural type that asks only for `set('toJSON', …)` plus the money-walkable schema surface, avoiding Mongoose's generic `Schema` type.

## Relationships
- **`./money-field`** — supplies `moneyPathsOf`, `padMoneyPaths`, `stringifyDecimals` and `MoneyWalkableSchema`. These implement the Decimal128 text and currency-padding steps.
- **`./versioning`** — `carryVersion` moves the edit counter so the item and update controllers can still derive the `ETag`.
- **`./revision-plugin`** — provides the `EDIT_REVISION` key. The `toJSON` transform copies the revision from the document onto the serialized object before running the shared transform, then the shared transform removes it from the wire shape.
- **`create-repository.ts`** — its `normalize` applies the returned transform to lean/aggregate results. Per the module comment, this is the second caller.
- **`src/modules/notes/model.ts`** — per the module comment, models call `applySerialization` and export the returned transform.
- Tests: `tests/unit/infrastructure/persistence/serialize.test.ts`, `tests/cross-cutting/serialize.property.test.ts`, and the integration tests `tests/integration/persistence/money-field.test.ts` and `tests/integration/persistence/revision.test.ts` cover this file.

## Notes
- Date and ObjectId text conversion runs only on the `toJSON` path, after `after`, because model steps may need real `Date`s (for example, to compute a business day). The lean/list path keeps its `Date` objects because its readers call `getTime()`.
- `toJSON` is set with `versionKey: false`, so Mongoose strips the version counter. The transform reads the revision from the document first, so the counter survives long enough for `carryVersion`.
- Money padding runs last, so `after` sees exact decimal text and nothing it adds escapes the currency's decimal places.
- `types.isDate` is a V8 brand check, so a `Date` from another realm (such as jest's sandbox) still matches.
- The transform mutates its input in place and returns it.
