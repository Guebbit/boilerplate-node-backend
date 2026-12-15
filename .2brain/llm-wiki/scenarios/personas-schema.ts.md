---
source: scenarios/personas-schema.ts
source_sha256: b8cb64b896ffc24c330b232c65510b2d9a73ee81e884683fe590818e369971af
context_sha256: 9b2468cde8a0ecc4984c69d16bc874d024f09f623f80ecf963011044007cfed4
generated_at: 2026-12-14T09:51:44.481564+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/personas-schema.ts

## Purpose
Defines the Zod schema for `shared/scenarios/personas.generated.yaml` (the demo login accounts, keyed by the persona names the paired frontend's journeys use) and is the single place that reads that file. It lives under `scenarios/` rather than `src/infrastructure/` because infrastructure must not import `scenarios/`.

## Key elements
- `PERSONA_NAMES`: re-exported from `./persona-names.generated`. It lists the names a journey can ask for, in seeding order, and `npm run regenerate` writes it from the merged file.
- `PersonaName`: the union type derived from `PERSONA_NAMES`.
- `personasSchema`: a strict Zod object with two fields.
  - `staffTotpSecret`: the base32 secret used for every authenticator-armed account.
  - `accounts`: a strict object with exactly one entry per `PersonaName`.
- Internal sub-schemas, all strict:
  - `accountSchema`: `email`, `username`, `defaultPassword`, `memberships` and `state`.
  - `membershipSchema`: `scope` (`'tenant'` or `'platform'`) and a non-empty `role` string.
  - `stateSchema`: the booleans `verified`, `active`, `twoFactor`, `authenticator` and `analyticsConsent`, plus a nullable email `pendingEmail`.
- `personas`: the parsed file, produced by `loadSharedRules('personas.generated', personasSchema, 'scenarios')`.

## Relationships
- `src/infrastructure/config/shared-rules/load.ts`: provides `loadSharedRules`, which reads and validates the YAML at import time.
- `scripts/contracts/generate-shared-rule-schemas.ts`: exports `personasSchema` as JSON Schema.
- `scenarios/accounts.ts`, `scenarios/users.ts`, `scenarios/access-model.ts` and `scenarios/config.ts`: neighboring scenario modules in the dependency graph. The file's content doesn't show how they use it.
- `tests/unit/scenarios/personas.test.ts`: tests the personas data. The schema comment says role names are checked against the roles file by that file's own test.

## Notes
- The schema does not validate role names, only that they are non-empty. A separate test checks them against the roles file.
- Because every schema is `strictObject`, unknown keys are rejected. Adding or removing a persona therefore means regenerating `persona-names.generated`, since `accounts` is built from `PERSONA_NAMES`.
- The `personas` export is read when the module is imported, so a malformed YAML file fails at load time.
