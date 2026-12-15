---
source: shared/scenarios/schemas/personas.generated.schema.json
source_sha256: 0f57b1fd671fc9d6fe9250ecd376709e4cd259e64e571b3f7d181e1b17b095b4
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T10:25:02.617846+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/scenarios/schemas/personas.generated.schema.json

## Purpose
A generated JSON Schema (draft 2020-12) describing the shape of the "personas" scenario data: a staff TOTP secret plus a set of named test accounts. It lets tooling validate persona fixtures. The `.generated` name suggests it is produced from another source (likely a typed schema) and should not be edited by hand.

## Key elements
- **`staffTotpSecret`**: required-looking top-level string, `minLength: 1`.
- **`accounts`**: object keyed by persona name. The visible entries are `admin`, `user`, `editor`, `moderator`, and `unverified`. More may follow, since the file is truncated here.
- **Per-account fields** (the same structure is repeated inline for each persona):
  - `email`: string with `format: email` and a regex `pattern`.
  - `username`: non-empty string.
  - `defaultPassword`: non-empty string.
  - `memberships`: array of `{ scope, role }`. `scope` is an enum of `tenant` or `platform`, and `role` is a non-empty string.
  - `state`: object with boolean flags `verified`, `active`, `twoFactor`, `authenticator` and `analyticsConsent`, plus `pendingEmail`. `pendingEmail` is an email string or `null`.
- All account objects, `memberships` items and `state` objects set `additionalProperties: false`. Every visible per-account field is listed in `required`, and all six `state` fields are required.

## Relationships
No graph neighbors. The file is standalone, and nothing in the provided context shows what generates or consumes it.

## Notes
- There are no `$ref` or `$defs`. The account schema is duplicated in full for each persona, which is typical of generated output.
- The email regex is applied alongside `format: email`, so validation does not depend on the validator's format support.
- Because `additionalProperties: false` is set at each level of an account, adding a new persona field requires regenerating the schema.
- The accounts include `defaultPassword` and `staffTotpSecret`, so the data they validate is test or scenario credentials.
