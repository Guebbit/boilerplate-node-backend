---
source: src/modules/users/rules.schema.ts
source_sha256: 3fd541a6358c88b676a9654e4eccba99ef56446974ab5f4f370c62e6dc83640d
context_sha256: 6277b53e7bc3f1afb11644d8caa61e5b9910f601b0be8f9824a0038ad1c62f4c
generated_at: 2026-12-14T12:20:56.126488+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/rules.schema.ts

## Purpose
Defines the schema of the `rules.yaml` file for the users module, and the spec for what `npm run regenerate` writes from it. Here, the rules data is the argon2id cost used for every new password hash. Per the module doc, the numbers and lists in these rules are data that the PHP twin copies.

## Key elements
- `rulesSchema`: strict Zod object (`z.strictObject`, so unknown keys are rejected) describing `rules.yaml`. It has a single `passwordHash` object with three positive-integer fields:
  - `memoryKib`: memory cost in KiB (argon2 `m`).
  - `passes`: passes over that memory (`t`).
  - `parallelism`: lanes (`p`).
- `rulesGenerate`: a `GenerateSpec` that names a generated output file in the users module as its `out` target. It exports `passwordHashCost`, taken as the `passwordHash` field with `verbatim` shape. Its description is "The argon2id cost every new password hash is made with."
- `positive` (not exported): `z.int().positive()`, shared by all three fields.

## Relationships
- Imports the `GenerateSpec` type from `src/infrastructure/config/shared-rules/generate-spec.ts`. It is a type-only import, and `rulesGenerate` is typed with it.

## Notes
- Because `rulesSchema` is a strict object, any new key in `rules.yaml` needs a matching schema entry first.
- The file named by `rulesGenerate.out` is generated output. Change the values in `rules.yaml` and regenerate rather than editing it by hand.
