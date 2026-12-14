---
source: scenarios/personas-schema.ts
source_sha256: b8cb64b896ffc24c330b232c65510b2d9a73ee81e884683fe590818e369971af
context_sha256: 0c74560e39d87452f5436195411ef383e8d6e3340893cd77a9118adfbe6eb415
generated_at: 2026-12-14T07:03:21.367488+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/personas-schema.ts

## Purpose

Defines the Zod schema for `shared/scenarios/personas.generated.yaml` (the demo login accounts, keyed by the names the paired frontend's journeys use) and is the single place that reads that file. It lives under `scenarios/` rather than `src/infrastructure/` because infrastructure must not import `scenarios/`.

## Key elements

- `PERSONA_NAMES` – re-exported from `./persona-names.generated`. It lists the names a journey can ask for, in seeding order, and `npm run regenerate` writes it from the merged file.
- `PersonaName` – the union type of the entries in `PERSONA_NAMES`.
- `personasSchema` – a strict Zod object with two fields:
  - `staffTotpSecret`: a non-empty base32 secret used for every authenticator-armed account.
  - `accounts`: a strict object with exactly one entry per `PersonaName`, so every named account must appear exactly once.
- Each account has `email`, `username`, `defaultPassword`, `memberships` and `state`.
  - A membership is `{ scope: 'tenant' | 'platform', role }`, where `role` is a non-empty string.
  - `state` holds the booleans `verified`, `active`, `twoFactor`, `authenticator` and `analyticsConsent`, plus `pendingEmail`, which is a nullable email.
- `personas` – the parsed file, loaded with `loadSharedRules('personas.generated', personasSchema, 'scenarios')`.

## Relationships

- `src/infrastructure/config/shared-rules/load.ts` provides `loadSharedRules`, which reads and validates the YAML against `personasSchema`.
- `scripts/contracts/generate-shared-rule-schemas.ts` exports `personasSchema` as JSON Schema.
- `scenarios/accounts.ts` and `scenarios/config.ts` are graph neighbors, which presumably consume `personas` or the `PersonaName` type. The file itself does not show how.
- `tests/unit/scenarios/personas.test.ts` tests this module. Per the comment on `membershipSchema`, role names are checked against the roles file by that test, not by the schema.

## Notes

- All objects are `strictObject`, so unknown keys are rejected.
- The `accounts` keys come from the generated `persona-names.generated` file. Adding a persona therefore means regenerating that file, not editing this schema.
- `personas` is loaded at import time, so a missing or invalid YAML file fails when this module is imported.
