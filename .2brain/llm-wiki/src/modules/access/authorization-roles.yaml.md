---
source: src/modules/access/authorization-roles.yaml
source_sha256: 0de63b4dbfc76943766dce2c2cdbf17ba48afa357152f714b8b704b9f2e5ad05
context_sha256: 4adef16862b3ba38d8bbf3123b3e6fe97de7b95e9de7c233f87b73940d719845
generated_at: 2026-12-24T23:50:22.947283+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/authorization-roles.yaml

## Purpose
Declares which permissions the `admin` role holds from the `access` module. Per its header comment, `npm run regenerate` merges it into `shared/rules/authorization-roles.generated.yaml`. The authorization model is described in `docs/understand/authorization-model.md`.

## Key elements
- `grants` is the top-level map from role or audience name to a list of granted items.
- `grants.admin` currently contains one entry, `RoleManagement`.

## Relationships
- `src/modules/access/authorization.yaml` is a sibling file in the same module. This file's content doesn't show how the two interact, so check that file and the authorization model doc for the link.

## Notes
- The generated file is the merge target, so make changes here and re-run `npm run regenerate`. Don't edit the generated file directly.
- The header says the file covers "each role and audience". Only `admin` is defined so far.
