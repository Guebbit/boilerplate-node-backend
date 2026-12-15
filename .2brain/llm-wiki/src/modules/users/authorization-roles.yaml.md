---
source: src/modules/users/authorization-roles.yaml
source_sha256: 3665b484e4b8a1afb8e79ec82357df89c4ea377d5d44b040322556b9108e3cb8
context_sha256: a179aa36dd4d451063f8cf920cc0accd8a55b0565cd0cf18cdd86515b4b32ee9
generated_at: 2026-12-14T12:15:56.763105+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/authorization-roles.yaml

## Purpose
Declares which permissions each role holds from the users module. Its entries are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. Background is in `docs/understand/authorization-model.md`.

## Key elements
A single top-level `grants` map from role name to a list of permission names:

- **support**: `UserDisplay`, `UserEditing`
- **moderator**: `UserDisplay`, `UserCreation`, `UserEditing`, `UserBanning`, `UserErasure`
- **admin**: `UserDisplay`, `UserCreation`, `UserEditing`, `UserBanning`, `UserErasure`

## Relationships
- Sits next to `src/modules/users/authorization.yaml` in the same module. This file only assigns permission names to roles, and the name `UserErasure` and the `delete:User` route are mentioned in a comment. The sibling file isn't shown, so it's not clear from this file what it defines. It most likely defines the permissions and rules these grants refer to.

## Notes
- `UserErasure` is listed explicitly for `moderator` rather than coming from a wildcard. A comment says this is so that the role gaining it is a deliberate decision, not something it absorbed from a rule.
- Even with `UserErasure`, the erasure route still needs a freshly proved session. The comment says `delete:User` carries `stepUp: critical`.
- `support` has no create, ban or erase permissions.
- The generated file `shared/rules/authorization-roles.generated.yaml` is built from this file by `npm run regenerate`, so it shouldn't be edited by hand. Change this file and rerun `npm run regenerate`.
