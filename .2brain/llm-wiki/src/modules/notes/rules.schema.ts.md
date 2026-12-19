---
source: src/modules/notes/rules.schema.ts
generated_at: 2026-12-19T04:41:34.850007+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/rules.schema.ts

## Purpose
Defines the schema of the notes module's `rules.yaml` and the spec for what `npm run regenerate` writes from it. `rules.yaml` holds the audit and analytics names as data, which the PHP twin copies. This file declares the notes module's two lists.

## Key elements
- `rulesSchema`: a strict Zod object (`z.strictObject`, so unknown keys are rejected) with two fields, both built with `keyedListSchema(regex)`:
  - `audit`: dotted `noun.verb` strings. The pattern is lowercase `[a-z][\d_a-z]*` segments with 2 to 4 segments joined by dots. These must be unique across modules, which `tests/cross-cutting/audit-actions.test.ts` checks.
  - `analytics`: snake-case event names with at least two underscore-separated lowercase-letter words (`/^[a-z]+(_[a-z]+)+$/`). Naming rules are in `docs/understand/analytics.md#naming`.
- `rulesGenerate`: a `GenerateSpec` whose `out` path is `src/modules/notes/rules.generated.ts`. It has two `keyed-list` exports:
  - `notesAuditActions`, from the `audit` field.
  - `notesAnalyticsEvents`, from the `analytics` field.

## Relationships
- Imports `keyedListSchema` and the `GenerateSpec` type from `src/infrastructure/config/shared-rules/generate-spec.ts`. That file provides the list-validation helper and the shape of the generation spec.

## Notes
- Each export's `field` must match a key in `rulesSchema`.
- Background is in `docs/understand/shared-rules.md#_3-·-layout`.
