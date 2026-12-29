---
source: src/modules/account/rules.schema.ts
source_sha256: 584b84d2124c4c1af0f6c4fd89d447bf8f6037897e7ac339de62a928d9aa2d92
context_sha256: 6277b53e7bc3f1afb11644d8caa61e5b9910f601b0be8f9824a0038ad1c62f4c
generated_at: 2026-12-29T06:21:25.207662+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/rules.schema.ts

## Purpose
Defines the Zod schema for the account module's section of `rules.yaml`, and the spec that tells `npm run regenerate` what to generate from it. The rules are two-factor lockout and delivered-code limits. They are kept as data because a PHP twin copies the same numbers.

## Key elements
- `count` (private): a positive whole number (`z.int().positive()`). Every numeric field uses it.
- `rulesSchema`: a `z.strictObject` with one top-level key, `twoFactor`. Strict objects reject unknown keys at every level.
  - `twoFactor.lockout`:
    - `maxFailures`: wrong codes before the account locks.
    - `lockMs`: how long the first lock of a run lasts, in ms. Each further lock doubles it.
    - `lockMaxMs`: the longest a lock may last, in ms.
    - `maxTotalFailures`: wrong codes in a row that stop the app and emailed codes. They stay stopped until a backup code works or an email undo leaves no app on.
  - `twoFactor.deliveredCodes`:
    - `digits`: digits in a delivered code.
    - `ttlMs`: how long a delivered code is accepted, in ms.
    - `resendSeconds`: seconds between two deliveries of the same method.
    - `maxAttempts`: wrong guesses one code tolerates before it is burned.
- `rulesGenerate`: a `GenerateSpec`. It writes `src/modules/account/rules.generated.ts` with one export, `twoFactorRules`. That export uses the `verbatim` shape on the `twoFactor` field. Its description is "The two-factor lockout and delivered-code limits."

## Relationships
- Imports the `GenerateSpec` type from `src/infrastructure/config/shared-rules/generate-spec.ts`. `rulesGenerate` is typed against it. It is a type-only import.
- The module's docs point to `docs/understand/shared-rules.md#_3-·-layout` for the layout.

## Notes
- Durations use different units. `lockMs`, `lockMaxMs` and `ttlMs` are milliseconds. `resendSeconds` is seconds.
- `rules.generated.ts` is an output file. Change the schema or `rules.yaml` and re-run `npm run regenerate`. Don't edit the generated file by hand.
