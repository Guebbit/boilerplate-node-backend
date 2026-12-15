---
source: src/modules/users/authorization.yaml
source_sha256: 8c9410774ee88114ad06c0243cc54090aecb0a0e52d37e6a605748121ebe7274
context_sha256: eebc1724c00fcf35732c67043260afd29fb8a2cd0096a092149e49cdddfab418
generated_at: 2026-12-14T12:16:02.177808+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/authorization.yaml

## Purpose
Declares the authorization rules and rule sets for the `users` module. It defines which permissions exist for acting on other people's `User` accounts, and bundles each into a named set. Each permission is scoped to the tenant.

## Key elements
- **`rules`**: five permission entries, all `subject: User`, `module: users`, `scope: tenant`:
  - `read:User`: read other people's accounts. Reading your own account is `account`, not a key.
  - `create:User`: create an account for someone else.
  - `update:User`: change someone else's profile (username, image, locale, phone, website). It excludes credentials, `active`, and the role, which is `assign:Role`.
  - `ban:User`: deactivate someone else's account, or lift the deactivation.
  - `delete:User`: erase someone else's account. It is the only rule with `stepUp: critical`.
- **`sets`**: five named sets, each containing exactly one rule:
  - `UserDisplay` → `read:User`
  - `UserCreation` → `create:User`
  - `UserEditing` → `update:User`
  - `UserBanning` → `ban:User`
  - `UserErasure` → `delete:User`

## Relationships
- `authorization-roles.yaml` is a neighbor in the same module. Set names such as `UserDisplay` and `UserErasure` are the units a role would refer to, though this file doesn't show how roles reference them.
- `openapi.yaml` is a neighbor in the same module. It is presumably where the user endpoints that these permissions protect are described, but this file doesn't show any link.

## Notes
- `delete:User` has `stepUp: critical`. A comment in the file says deletion is irreversible and affects somebody else. A stolen session shouldn't reach it on the strength of a login from earlier that day, so recent re-authentication is presumably required.
- Role changes are not covered here. The `update` rule's description says that is `assign:Role`, which is defined elsewhere.
- Rules use the `action:Subject` naming form, such as `read:User`, in the `rules` lists of the sets.
