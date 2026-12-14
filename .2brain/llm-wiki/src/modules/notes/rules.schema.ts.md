---
source: src/modules/notes/rules.schema.ts
generated_at: 2026-12-14T08:15:56.671353+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/rules.schema.ts

## Purpose
Defines the schema of the notes module's `rules.yaml` (audit action names and analytics event names, kept as data so the PHP twin can copy them) and the spec for what `npm run regenerate` writes from it. It is the notes module's instance of the shared-rules layout.

## Key elements
- `rulesSchema` — strict Zod object (`z.strictObject`, so unknown keys are rejected) describing `rules.yaml`, with two keyed lists:
  - `audit` — dotted `noun.verb` strings. The regex requires 2–4 dot-separated segments, each lowercase-starting and made of lowercase letters, digits and underscores. The names must be unique across modules, which `tests/cross-cutting/audit-actions.test.ts` checks.
  - `analytics` — snake-case event names, matching `^[a-z]+(_[a-z]+)+$` (at least two lowercase-letter words joined by underscores). Naming is documented in `docs/understand/analytics.md#naming`.
- `rulesGenerate` — a `GenerateSpec` whose `out` target is `rules.generated.ts` in this module's directory. It has two `keyed-list` exports:
  - `notesAuditActions`, from the `audit` field.
  - `notesAnalyticsEvents`, from the `analytics` field.

## Relationships
- Imports `keyedListSchema` and the `GenerateSpec` type from `src/infrastructure/config/shared-rules/generate-spec.ts`. `keyedListSchema` builds both list schemas from a per-entry regex. `GenerateSpec` types the generation spec.

## Notes
- The regex for `analytics` allows only lowercase letters in each word, with no digits. `audit` segments do allow digits and underscores.
- Layout is documented in `docs/understand/shared-rules.md#_3-·-layout`.
