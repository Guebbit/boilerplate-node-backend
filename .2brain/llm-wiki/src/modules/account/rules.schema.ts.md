---
source: src/modules/account/rules.schema.ts
generated_at: 2026-12-14T11:17:39.438755+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/rules.schema.ts

## Purpose
Defines the Zod schema for the account module's section of `rules.yaml`, and the spec that tells the regeneration step (`npm run regenerate`) what to write from it. The file holds the two-factor lockout and delivered-code limits as data. Its header says these are numbers and lists that the PHP twin copies.

## Key elements
- `count` (private): a positive whole number (`z.int().positive()`). Every field uses it.
- `rulesSchema`: a `z.strictObject` for the `rules.yaml` shape, so unknown keys are rejected. It has one top-level key, `twoFactor`, with two groups:
  - `lockout`:
    - `maxFailures`: wrong codes before the account locks.
    - `lockMs`: how long the first lock of a run lasts. Each further lock doubles it.
    - `lockMaxMs`: the longest a lock may last.
    - `maxTotalFailures`: wrong codes in a row after which only a backup code works.
  - `deliveredCodes`:
    - `digits`: digits in a delivered code.
    - `ttlMs`: how long a delivered code is accepted.
    - `resendSeconds`: seconds between two deliveries of the same method.
    - `maxAttempts`: wrong guesses one code tolerates before it is burned.
- `rulesGenerate` (`GenerateSpec`): sets the generated output file (`rules.generated.ts`, in the same directory). It declares one export, `twoFactorRules`, with shape `verbatim` taken from the `twoFactor` field.

## Relationships
- Imports the `GenerateSpec` type from `src/infrastructure/config/shared-rules/generate-spec.ts`. `rulesGenerate` is typed with it. The import is type-only.

## Notes
- Time units are mixed. Lock and code lifetimes (`lockMs`, `lockMaxMs`, `ttlMs`) are in milliseconds, but `resendSeconds` is in seconds.
- The generated output is written by `npm run regenerate`. Change the values in `rules.yaml` and this schema, then rerun it, rather than editing the generated file by hand.
