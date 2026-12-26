---
source: src/modules/account/rules.schema.ts
source_sha256: 0e93c39eeb2c948efb4233d9f454398343d30f1212710665b6b5cc94d7cdffe1
context_sha256: 6277b53e7bc3f1afb11644d8caa61e5b9910f601b0be8f9824a0038ad1c62f4c
generated_at: 2026-12-24T23:58:07.069244+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/rules.schema.ts

## Purpose
Defines the Zod schema for the account module's section of `rules.yaml`, and the spec that tells the generator what to emit from it. The file holds the two-factor lockout and delivered-code limits as data. Per its header, these are numbers and lists that a PHP twin copies. `npm run regenerate` writes a generated TypeScript file from this schema.

## Key elements
- `rulesSchema`: a `z.strictObject` that validates `rules.yaml`. Unknown keys are rejected at every level. It has a single top-level key, `twoFactor`, with two groups:
  - `lockout`:
    - `maxFailures`: wrong codes before the account locks.
    - `lockMs`: duration of the first lock in a run, in milliseconds. Each further lock doubles it.
    - `lockMaxMs`: the longest a lock may last, in milliseconds.
    - `maxTotalFailures`: wrong codes in a row after which only a backup code works.
  - `deliveredCodes`:
    - `digits`: digits in a delivered code.
    - `ttlMs`: how long a delivered code is accepted, in milliseconds.
    - `resendSeconds`: seconds between two deliveries of the same method.
    - `maxAttempts`: wrong guesses one code tolerates before it is burned.
- `count` (module-private): `z.int().positive()`. Every field uses it, so each value must be a positive whole number.
- `rulesGenerate`: a `GenerateSpec` that sets the output path (a `rules.generated.ts` file in the account module directory). It declares one export, `twoFactorRules`, with `shape: 'verbatim'` and `field: 'twoFactor'`. That export carries the whole `twoFactor` section.

## Relationships
- Imports the `GenerateSpec` type from `src/infrastructure/config/shared-rules/generate-spec.ts`, which defines the contract that `rulesGenerate` follows.

## Notes
- Unit conventions differ between fields. Most durations are in milliseconds (`*Ms`), but `resendSeconds` is in seconds.
- The header points to `docs/understand/shared-rules.md#_3-·-layout` for the layout of the shared-rules system.
