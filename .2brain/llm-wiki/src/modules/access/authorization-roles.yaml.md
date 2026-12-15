---
source: src/modules/access/authorization-roles.yaml
source_sha256: 0de63b4dbfc76943766dce2c2cdbf17ba48afa357152f714b8b704b9f2e5ad05
context_sha256: 720e720be3f92d9accb00b15b2a742a893955124d6fc23c006cf32d8340781cc
generated_at: 2026-12-14T11:05:50.050439+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/authorization-roles.yaml

## Purpose
Declares which grants each role (and audience) holds from the `access` module. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` is run. Background is in `docs/understand/authorization-model.md`.

## Key elements
- `grants`: top-level map of role name to a list of grants held by that role.
- `grants.admin`: currently lists a single grant, `RoleManagement`.

## Relationships
- `shared/rules/authorization-roles.generated.yaml`: the generated output. This file is an input to it, merged in by `npm run regenerate`.
- `src/modules/access/authorization.yaml`: sits alongside this file in the same module. The file itself does not reference it, so no further interaction is visible here.

## Notes
- Edit this file, not the generated YAML. Changes to the generated file will be overwritten on the next regeneration.
- Run `npm run regenerate` after editing so the shared output picks up the change.
