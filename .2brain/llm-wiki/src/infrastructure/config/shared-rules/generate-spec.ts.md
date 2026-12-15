---
source: src/infrastructure/config/shared-rules/generate-spec.ts
source_sha256: d96897a95b4dac8f4ddb7ea679a3b5fe09c807f8d5c66d2782aea9724e7306e3
context_sha256: 5e32dc29a374d19e73b9dd0f5fa5250a6c232e70e3b68bddb0744c41e8e8472d
generated_at: 2026-12-14T10:38:14.347013+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/generate-spec.ts

## Purpose
Defines the types that describe how a shared-rules file is turned into a committed `as const` TypeScript file, plus a Zod helper for one list shape (`keyed-list`). It is read by the `regenerate` step, never at runtime. Only relative imports are allowed (see `load.ts`).

## Key elements
- `GenerateShape`: `'verbatim' | 'keyed-list'`. `verbatim` dumps the parsed data as an `as const` literal. `keyed-list` turns a list of `{ value, description }` into `{ KEY: 'value' }`, with one JSDoc per key.
- `GeneratedExport`: one exported constant in a generated file. Fields: `exportName`, `shape`, optional `field` (the top-level YAML field it comes from; the whole document when absent), and `description` (the constant's docblock).
- `GenerateSpec`: what a rules file generates. `out` is the repo-relative path of the committed generated file. `exports` is the ordered, readonly list of constants it holds.
- `KeyedEntry`: one `keyed-list` entry. `value` is the wire string, from which the key is derived. `description` is the key's docblock.
- `keyedListSchema(pattern)`: returns a `z.ZodType<KeyedEntry[]>`. The list must be non-empty. Each entry is a strict object with a `value` matching `pattern` and a non-empty `description`. Values must be unique, otherwise the error is `'a value is listed twice'`.

## Relationships
- The rule schema files (`src/modules/account/rules.schema.ts`, `src/modules/notes/rules.schema.ts`, `src/modules/users/rules.schema.ts`, `src/modules/webhooks/rules.schema.ts`) are the consumers of these types and of `keyedListSchema`. They declare their generation spec and validate their keyed lists with it.
- `registry.ts` and `audit-actions.ts` sit in the same `shared-rules` directory and are graph neighbors of this file.
- `scripts/contracts/generate-shared-rule-schemas.ts` and `scripts/contracts/shared-rules-render.ts` do the generation. They read the spec and render each shape into the generated output.
- `tests/unit/scripts/contracts/shared-rules-render.test.ts` tests the rendering side.

## Notes
- The `message` option in the refine carries an `eslint-disable` for `no-deprecated`. Zod 4 still accepts `message`, and moving every refine to `error` is left as a separate sweep.
- Layout docs are at `docs/understand/shared-rules.md#_3-·-layout`.
