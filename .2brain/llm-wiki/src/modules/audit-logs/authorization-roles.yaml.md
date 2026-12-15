---
source: src/modules/audit-logs/authorization-roles.yaml
source_sha256: e62634b7e4b4b45a0fbb651b78ab15588ccd62d5f1df58c632a46bd4f76901a9
context_sha256: e246d121d37d93d543af42e76d6c62764ed9fb9a779f21d091977435dec7f6b1
generated_at: 2026-12-14T11:49:08.920686+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/authorization-roles.yaml

## Purpose
Declares which permissions the roles and audiences hold from the audit-logs module. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The header points to `docs/understand/authorization-model.md` for background.

## Key elements
- `grants`: top-level map from role or audience name to a list of permissions.
- `grants.admin`: gives the `admin` role the `AuditDisplay` permission. This is the only grant in the file.

## Relationships
- `src/modules/audit-logs/authorization.yaml`: sits in the same module and is the neighbor in the dependency graph. The file's content doesn't show how the two interact. `AuditDisplay` is presumably defined there, but this file doesn't say so.

## Notes
- The merged file `shared/rules/authorization-roles.generated.yaml` is generated, so edit this source file and rerun `npm run regenerate`. Don't edit the generated output directly.
- Roles and audiences that aren't listed under `grants` receive nothing from this module.
