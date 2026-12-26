---
source: src/modules/webhooks/rules.schema.ts
source_sha256: 3a2e9f6a12179c2f90dc92178b9ff9b276b62dc391a05a1d8f12a182537b6515
context_sha256: 6277b53e7bc3f1afb11644d8caa61e5b9910f601b0be8f9824a0038ad1c62f4c
generated_at: 2026-12-25T00:39:59.936798+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/rules.schema.ts

## Purpose
Defines the Zod schema for `rules.yaml` in the webhooks module. It also declares what `npm run regenerate` writes from that file. The rules are the retry ladder and the auto-disable thresholds. These are numbers that a PHP twin also copies, and they are kept here as data.

## Key elements
- `count` (internal): a positive integer, `z.int().positive()`.
- `rulesSchema`: a strict object (unknown keys are rejected at every level) with two sections:
  - `retry.delaysMs`: an array of at least one `count`. Each entry is the wait in milliseconds after a failed attempt, and the last entry ends the ladder.
  - `autoDisable.maxConsecutiveFailures`: the number of exhausted retry chains in a row before a subscription auto-disables.
  - `autoDisable.minFailingMs`: how long, in milliseconds, the failure streak must have run.
- `rulesGenerate`: a `GenerateSpec` that sets the output path `src/modules/webhooks/domain/rules.generated.ts` and has two exports, both with shape `verbatim`:
  - `retryRules`, copied from the `retry` field.
  - `autoDisableRules`, copied from the `autoDisable` field.

## Relationships
- Imports the `GenerateSpec` type from `src/infrastructure/config/shared-rules/generate-spec.ts`. `rulesGenerate` is typed against it, which fixes the `out` and `exports` structure.

## Notes
- Because the schema uses `strictObject`, any key in `rules.yaml` that isn't listed here fails validation.
- Every number must be a positive integer. Durations are in milliseconds.
- The `retryRules` and `autoDisableRules` exports mirror the YAML `retry` and `autoDisable` sections directly.
