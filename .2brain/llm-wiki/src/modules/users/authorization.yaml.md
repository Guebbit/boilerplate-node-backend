---
source: src/modules/users/authorization.yaml
source_sha256: 8c9410774ee88114ad06c0243cc54090aecb0a0e52d37e6a605748121ebe7274
context_sha256: 0a9c1d2552db36093dbe557de06774934d892aa164ab953bdf10dfb52204934e
generated_at: 2026-12-25T00:32:41.220435+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/authorization.yaml

## Purpose
Declares the authorization rules (permission keys) and rule sets for the `users` module. Each rule is an `action:subject` pair with a module, a scope, and a description. Sets bundle rules into named, grantable units.

## Key elements
- **`rules`**: five rules on subject `User`, all `module: users` and `scope: tenant`.
  - `read:User`: read other people's accounts. Reading your own account is covered by `account`, not a key.
  - `create:User`: create an account for someone else.
  - `update:User`: change someone else's profile (username, image, locale, phone, website). It never covers credentials, `active`, or the role. Role changes are `assign:Role`.
  - `ban:User`: deactivate someone else's account, or lift the deactivation.
  - `delete:User`: erase someone else's account. This is the only rule with `stepUp: critical`.
- **`sets`**: five named sets, each containing exactly one rule.
  - `UserDisplay` → `read:User`
  - `UserCreation` → `create:User`
  - `UserEditing` → `update:User`
  - `UserBanning` → `ban:User`
  - `UserErasure` → `delete:User`

## Relationships
- Its neighbor `authorization-roles.yaml` is in the same module directory. The file content here does not show how the two connect. Sets are presumably what roles reference, but nothing in this file confirms it.

## Notes
- `delete:User` sets `stepUp: critical`. A comment says the action is irreversible and affects another person, so a stolen session shouldn't be able to use it based on a login from that morning. The other rules have no `stepUp`.
- All rules are about *other* users. Self-service actions are deliberately excluded, and the role is handled outside this module by `assign:Role`.
- Set names are not tied to rule names (for example `UserErasure` wraps `delete:User`). Rules in `sets` are referenced as `action:Subject` strings.
