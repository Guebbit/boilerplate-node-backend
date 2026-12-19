---
source: src/modules/webhooks/rules.schema.ts
generated_at: 2026-12-19T06:25:52.142985+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/rules.schema.ts

## Purpose
Defines the Zod schema for `rules.yaml` in the webhooks module, and declares what `npm run regenerate` writes from it. The file holds the webhook retry ladder and the auto-disable thresholds as data. The module doc says these are numbers and lists that the PHP twin copies.

## Key elements
- `count` (internal): a positive integer, `z.int().positive()`. All numeric fields use it.
- `rulesSchema`: a strict Zod object, so unknown keys are rejected at every level. It has two sections:
  - `retry.delaysMs`: a non-empty array of counts. Each entry is the wait in milliseconds after a failed attempt, and the last entry ends the ladder.
  - `autoDisable.maxConsecutiveFailures`: the number of exhausted retry chains in a row before a subscription auto-disables.
  - `autoDisable.minFailingMs`: how long, in milliseconds, the failing streak must have run.
- `rulesGenerate` (a `GenerateSpec`): sets the generated output path (the `out` field) to `src/modules/webhooks/domain/rules.generated.ts`. It declares two exports, both with `shape: 'verbatim'`:
  - `retryRules`, copied from the `retry` field.
  - `autoDisableRules`, copied from the `autoDisable` field.

## Relationships
- Imports the `GenerateSpec` type from `src/infrastructure/config/shared-rules/generate-spec.ts`. `rulesGenerate` is typed against it. The import is type-only.

## Notes
- Because `strictObject` is used, any new key in `rules.yaml` must be added to `rulesSchema` first, or validation fails.
- The file named in `rulesGenerate.out` is generated output, so change the values in `rules.yaml` and re-run `npm run regenerate` rather than editing it by hand.
