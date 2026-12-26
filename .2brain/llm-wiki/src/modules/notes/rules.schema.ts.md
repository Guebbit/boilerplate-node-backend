---
source: src/modules/notes/rules.schema.ts
source_sha256: 0fc418e98ce9ee486e40d1c575085b920c179216d4f5db6fda59703f866b7275
context_sha256: 6277b53e7bc3f1afb11644d8caa61e5b9910f601b0be8f9824a0038ad1c62f4c
generated_at: 2026-12-24T23:34:43.718580+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/rules.schema.ts

## Purpose
Declares the schema of the notes module's `rules.yaml` and the spec for what `npm run regenerate` produces from it. `rules.yaml` holds the module's audit action names and analytics event names as data, which the PHP twin also copies. The "Here" part of the module doc says the file covers the note's two lists.

## Key elements
- `rulesSchema`: a strict Zod object (`z.strictObject`, so unknown keys are rejected) with two fields, both built with `keyedListSchema(regex)`:
  - `audit`: dotted `noun.verb` strings. Each segment is lowercase and may contain digits and underscores. There are 2 to 4 segments. The names must be unique across modules, and `tests/cross-cutting/audit-actions.test.ts` checks that.
  - `analytics`: snake-case event names with at least two lowercase-letter words joined by underscores. Naming rules are in `docs/understand/analytics.md#naming`.
- `rulesGenerate`: a `GenerateSpec` that writes the generated output file `rules.generated.ts` (path `src/modules/notes/rules.generated.ts`) as configured by its `out` field. It has two `keyed-list` exports:
  - `notesAuditActions`, from the `audit` field.
  - `notesAnalyticsEvents`, from the `analytics` field.

## Relationships
- Imports `keyedListSchema` and the `GenerateSpec` type from `src/infrastructure/config/shared-rules/generate-spec.ts`. `keyedListSchema` builds the field schemas, and `GenerateSpec` types `rulesGenerate`. That file is the shared infrastructure that consumes this spec.

## Notes
- The generated output is written by the regenerate step. Edit `rules.yaml` and this schema, not the generated file.
- The `field` values in `rulesGenerate` have to match the keys of `rulesSchema` (`audit`, `analytics`).
- The module doc points to `docs/understand/shared-rules.md#_3-·-layout` for the layout.
