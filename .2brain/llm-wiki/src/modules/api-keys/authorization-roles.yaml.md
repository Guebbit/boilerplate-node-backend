---
source: src/modules/api-keys/authorization-roles.yaml
source_sha256: 0eba95b231b5e37ce748fc5227412d709670d0570b2d758d7c55bcf0f48d7331
context_sha256: c6372bee225338e111c35c74b68ba93cf882b70434f5b3e1405c399969260e83
generated_at: 2026-12-14T11:44:40.306605+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/authorization-roles.yaml

## Purpose
Declares which authorization grants the `api-keys` module contributes to each role. Per the file's header, its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The header points to `docs/understand/authorization-model.md` for background on the model.

## Key elements
- `grants`: top-level map from role (or audience) name to a list of grants held from this module.
- `grants.admin`: gives the `admin` role two grants, `ApiKeyDisplay` and `ApiKeyManagement`.

## Relationships
- `src/modules/api-keys/authorization.yaml` is the module's other authorization file. This file only lists grant names. The file content doesn't show how the two are linked, so check that file for where `ApiKeyDisplay` and `ApiKeyManagement` are defined.

## Notes
- The generated output at `shared/rules/authorization-roles.generated.yaml` is produced by `npm run regenerate`. Edit this source file, not the generated one, and re-run the command afterward.
- Only `admin` is granted anything here. No other roles or audiences appear.
