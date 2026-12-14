---
source: shared/scenarios/schemas/personas.generated.schema.json
source_sha256: 0f57b1fd671fc9d6fe9250ecd376709e4cd259e64e571b3f7d181e1b17b095b4
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T07:35:03.835425+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/scenarios/schemas/personas.generated.schema.json

## Purpose
A generated JSON Schema (draft 2020-12) describing the shape of the "personas" scenario data: a staff TOTP secret plus a set of named test accounts. It lets scenario/persona data be validated for structure before use. The `.generated` name indicates it is produced by tooling and should not be edited by hand.

## Key elements
- `staffTotpSecret`: top-level string (`minLength: 1`) holding a TOTP secret for staff.
- `accounts`: object keyed by persona name. Visible keys are `admin`, `user`, `editor`, `moderator`, and `unverified`. Each has an identical account definition (the schema is fully inlined, with each persona's definition written out in full).
- Per-account fields:
  - `email`: string with `format: email` plus a regex `pattern`.
  - `username`, `defaultPassword`: non-empty strings.
  - `memberships`: array of `{ scope, role }`, where `scope` is `"tenant"` or `"platform"` and `role` is a non-empty string; extra properties are disallowed.
  - `state`: object with booleans `verified`, `active`, `twoFactor`, `authenticator`, `analyticsConsent`, and `pendingEmail` (an email string or `null`). All six are required and no extras are allowed.
- All account objects require `email`, `username`, `defaultPassword`, `memberships`, and `state`, with `additionalProperties: false`.

## Relationships
No graph neighbors are listed, so no dependencies or consumers are visible from this file.

## Notes
- Because it is generated and fully inlined, the same account block is repeated for every persona, which makes the file large. Change the generating source rather than this file.
- The email regex is duplicated in `email` and `pendingEmail` for every persona.
- The shown portion of the file does not reveal the top-level `required` list or any personas beyond `unverified`.
