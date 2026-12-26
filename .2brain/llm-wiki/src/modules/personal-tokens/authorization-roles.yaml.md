---
source: src/modules/personal-tokens/authorization-roles.yaml
source_sha256: 4f767e91c2d7ae1ba84eefdbb87b06fb94f668bd0230dba3fc74d7242c248acf
context_sha256: 7e6b1aa3dc9aa6e13e5b7a372199d9665838cfc88f6da4335a83b0fad955e8e9
generated_at: 2026-12-25T00:26:27.369038+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/authorization-roles.yaml

## Purpose
Declares which authorization grants each role or audience receives from the personal-tokens module. Per the header comment, its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The authorization model is documented in `docs/understand/authorization-model.md`.

## Key elements
A single top-level `grants` map from role name to a list of grant names:
- `admin`: `PersonalTokenDisplay`, `PersonalTokenManagement`
- `unverified`: `PersonalTokenOwn`
- `customer`: `PersonalTokenOwn`

## Relationships
- The neighboring `src/modules/personal-tokens/authorization.yaml` is the other authorization file in the same module. This file's content doesn't show how the two are linked. The grant names it uses (`PersonalTokenDisplay`, `PersonalTokenManagement`, `PersonalTokenOwn`) are presumably defined there, but that isn't visible here.

## Notes
- The shared file `shared/rules/authorization-roles.generated.yaml` is generated, so changes to role grants for this module should be made here and then followed by `npm run regenerate`. Don't edit the generated file directly.
- `unverified` and `customer` get the same grant (`PersonalTokenOwn`). Only `admin` gets display and management grants.
