---
source: src/modules/webhooks/rules.schema.ts
generated_at: 2026-12-14T12:38:50.611446+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/rules.schema.ts

## Purpose
Defines the Zod schema for `rules.yaml` in the webhooks module. It also declares what `npm run regenerate` writes from that file. The rules are numbers and lists that the PHP twin also uses, kept here as data. This file covers the retry ladder and the auto-disable thresholds.

## Key elements
- `count` (private): a positive integer, `z.int().positive()`. Every numeric field uses it.
- `rulesSchema`: a strict object (`z.strictObject`, so unknown keys are rejected) with two sections:
  - `retry.delaysMs`: a non-empty array of counts. Each entry is the wait in milliseconds after a failed attempt, and the last entry ends the ladder.
  - `autoDisable.maxConsecutiveFailures`: how many exhausted chains in a row it takes before a subscription auto-disables.
  - `autoDisable.minFailingMs`: how long the failure streak must have run, in milliseconds.
- `rulesGenerate`: a `GenerateSpec` that sets the generation output path to `src/modules/webhooks/domain/rules.generated.ts`. It has two exports, both with shape `verbatim`:
  - `retryRules`, taken from the `retry` field ("The retry ladder.").
  - `autoDisableRules`, taken from the `autoDisable` field ("When a failing subscription is switched off.").

## Relationships
- It imports the `GenerateSpec` type from `src/infrastructure/config/shared-rules/generate-spec.ts` (type-only import). `rulesGenerate` is typed against it.

## Notes
- The output file is written by `npm run regenerate`, so change `rules.yaml` and regenerate instead of editing the output.
- The schema is strict at every level, so any extra key in `rules.yaml` fails validation.
- Both generated exports copy their YAML sections as-is (`verbatim`), so the YAML field names become the exported object's property names.
