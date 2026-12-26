---
source: src/modules/personal-tokens/authorization.yaml
source_sha256: 9dc8c9f6ab87a7d1a55a2acea1718b970684bf1f5d6ef4ead00e1678b83cf55c
context_sha256: 97bb6be2bf0707e5bd8188a87b4c0be23cc4e6e6537d7c758481145192cfd7fb
generated_at: 2026-12-25T00:26:33.739179+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/authorization.yaml

## Purpose
Declares the authorization rules and rule sets for the `personal-tokens` module. It defines which actions exist on the `PersonalToken` subject and groups them into named sets that can be granted to roles. The design keeps tokens from managing tokens: only `create` can be held by a credential, and it carries a step-up requirement.

## Key elements
- **`rules`** — five rules, all with `subject: PersonalToken`, `module: personal-tokens`, `scope: tenant`:
  - `read`: list and read the caller's own tokens, never the secret. `credential: false`. Condition `userId: $caller.id`.
  - `create`: make a personal token for one's own scripts. It can hold only rules the person holds. It has `stepUp: critical` and no `credential: false`. The file comment explains this: a token outlives the session that made it, so a stolen access token must not be able to mint one.
  - `delete`: revoke one's own token. This is a soft, immediate revoke and the row stays readable. `credential: false`. Condition `userId: $caller.id`.
  - `readAll`: list every person's tokens, with the owner's name and never a secret. `credential: false`. This is a staff action.
  - `deleteAll`: revoke any person's token, and the owner is mailed who did it. `credential: false`. This is a staff action.
- **`sets`** — named bundles of rules:
  - `PersonalTokenOwn`: `read`, `create` and `delete` on `PersonalToken`.
  - `PersonalTokenDisplay`: `readAll:PersonalToken`.
  - `PersonalTokenManagement`: `deleteAll:PersonalToken`.

## Relationships
- `authorization-roles.yaml` sits beside this file in the module. Its likely role is to assign these sets to roles. This file only defines the rules and sets.
- `openapi.yaml` is the module's API description. The `action:subject` pairs defined here are the permissions its endpoints would be checked against.

## Notes
- `credential: false` means a token credential cannot hold that rule. Every rule except `create` has it. `create` is blocked for tokens by its `stepUp: critical` tier, as the file's header comment explains.
- For the plain actions (`read`, `delete`), the `userId: $caller.id` condition restricts access to the caller's own rows. The header comment says the condition rides into the query.
- Own-token access and all-token access are separate actions (`read` vs `readAll`, `delete` vs `deleteAll`). They sit in separate sets so each can be granted on its own.
