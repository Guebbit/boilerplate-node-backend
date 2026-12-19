---
source: src/modules/account/rules.schema.ts
generated_at: 2026-12-19T06:18:02.186551+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/rules.schema.ts

## Purpose
Defines the Zod schema for the account module's section of `rules.yaml`. It also declares what `npm run regenerate` writes from that section. The rules are the two-factor lockout numbers and the delivered-code limits. They are kept as data because a PHP twin copies the same numbers and lists.

## Key elements
- **`count`** (private): a positive whole number, `z.int().positive()`. Every field below uses it.
- **`rulesSchema`**: a `z.strictObject`, so unknown keys are rejected. It has one top-level key, `twoFactor`, with two groups:
  - `lockout`:
    - `maxFailures`: wrong codes before the account locks.
    - `lockMs`: length of the first lock in a run, in milliseconds. Each further lock doubles it.
    - `lockMaxMs`: the longest a lock may last, in milliseconds.
    - `maxTotalFailures`: wrong codes in a row after which only a backup code works.
  - `deliveredCodes`:
    - `digits`: digits in a delivered code.
    - `ttlMs`: how long a delivered code is accepted, in milliseconds.
    - `resendSeconds`: seconds between two deliveries of the same method.
    - `maxAttempts`: wrong guesses one code tolerates before it is burned.
- **`rulesGenerate`** (`GenerateSpec`): sets the generated output file path (a `rules.generated.ts` next to this file, in the account module). It has one export, `twoFactorRules`. That export uses the `verbatim` shape and takes the `twoFactor` field as-is.

## Relationships
- Imports the `GenerateSpec` type from `src/infrastructure/config/shared-rules/generate-spec.ts`. `rulesGenerate` must conform to that type. The import is type-only.

## Notes
- Time units are mixed. Fields ending in `Ms` are milliseconds, but `resendSeconds` is in seconds.
- The generated output is produced by `npm run regenerate` and shouldn't be edited by hand. Change `rules.yaml` and this schema, then regenerate.
