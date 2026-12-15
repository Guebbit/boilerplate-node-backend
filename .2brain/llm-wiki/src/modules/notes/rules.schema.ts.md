---
source: src/modules/notes/rules.schema.ts
generated_at: 2026-12-14T12:02:21.877257+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/rules.schema.ts

## Purpose
Defines the schema of the notes module's `rules.yaml` and the spec for what `npm run regenerate` writes from it. `rules.yaml` holds the module's audit action names and analytics event names as data, which the PHP twin also copies. For the notes module, this file declares the two lists.

## Key elements
- `rulesSchema`: a strict Zod object (unknown keys are rejected) with two fields, each built with `keyedListSchema(...)`:
  - `audit`: entries must match the regex `^[a-z][\d_a-z]*(\.[a-z][\d_a-z]*){1,3}$`. These are dotted `noun.verb` strings, unique across modules.
  - `analytics`: entries must match the regex `^[a-z]+(_[a-z]+)+$`. These are snake_case event names with at least two segments.
- `rulesGenerate` (a `GenerateSpec`): sets the generated output path to `src/modules/notes/rules.generated.ts` and declares two `keyed-list` exports:
  - `notesAuditActions`, from the `audit` field. It is the audit action vocabulary this module owns.
  - `notesAnalyticsEvents`, from the `analytics` field. It is the event names this module fires, keyed by intent.

## Relationships
- Imports `keyedListSchema` and the `GenerateSpec` type from `src/infrastructure/config/shared-rules/generate-spec.ts`. That file supplies the list-schema builder and the spec shape, and this file supplies the module-specific regexes, field names and export names.

## Notes
- Audit action uniqueness across modules is checked by `tests/cross-cutting/audit-actions.test.ts`.
- The analytics naming convention is documented in `docs/understand/analytics.md#naming`.
- The output named by `rulesGenerate.out` is produced by `npm run regenerate`, so change the names in `rules.yaml` and regenerate rather than editing the output by hand.
