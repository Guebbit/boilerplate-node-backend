---
source: src/infrastructure/config/shared-rules/generate-spec.ts
source_sha256: d96897a95b4dac8f4ddb7ea679a3b5fe09c807f8d5c66d2782aea9724e7306e3
context_sha256: e0960230f60e575477a023762401f3f2c9ee0f4e2ce124a3652eae057ccae73a
generated_at: 2026-12-14T07:47:29.310539+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/generate-spec.ts

## Purpose
Defines the types a shared-rules file uses to declare how it becomes a committed `as const` TypeScript file, plus one Zod schema helper for the `keyed-list` shape. It is read by the `regenerate` step only, never at runtime. It uses relative imports only (see `load.ts`).

## Key elements
- `GenerateShape`: `'verbatim' | 'keyed-list'`. `verbatim` dumps the parsed data as an `as const` literal. `keyed-list` turns a list of `{ value, description }` into `{ KEY: 'value' }` with one JSDoc per key.
- `GeneratedExport`: one exported constant. Fields are `exportName`, `shape`, an optional `field` (the top-level YAML field it comes from; the whole document when absent) and `description` (the constant's docblock).
- `GenerateSpec`: what a rules file generates. `out` is the repo-relative path of the committed generated file, and `exports` is the ordered list of `GeneratedExport`.
- `KeyedEntry`: one `keyed-list` entry. `value` is the wire string, from which the key is derived. `description` is the key's docblock.
- `keyedListSchema(pattern)`: returns a `z.ZodType<KeyedEntry[]>`. Entries are strict objects, with `value` matching `pattern` and `description` non-empty. The list must have at least one entry, and values must be unique (the error is `'a value is listed twice'`).

## Relationships
- `registry.ts` and `audit-actions.ts` are in the same shared-rules directory. Rules declare a `GenerateSpec` through these types, and `keyedListSchema` is the helper for `keyed-list` fields.
- `src/modules/notes/rules.schema.ts` is a rules schema that works with these spec types and the helper.
- `scripts/contracts/generate-shared-rule-schemas.ts` and `scripts/contracts/shared-rules-render.ts` are the `regenerate` tooling that reads the spec to write the generated files.
- `tests/unit/scripts/contracts/shared-rules-render.test.ts` tests that rendering.

## Notes
- The `eslint-disable` on `message` is deliberate: Zod 4 still accepts `message`, and migrating every refine to `error` is a separate sweep.
- Further background is in `docs/understand/shared-rules.md#_3-·-layout`.
