---
source: src/modules/personal-tokens/authorization.yaml
source_sha256: 9dc8c9f6ab87a7d1a55a2acea1718b970684bf1f5d6ef4ead00e1678b83cf55c
context_sha256: 1aca2bafb1dc7cacfef904459c7d2db7b229e8e9020637187cf19e9bae9c7bdc
generated_at: 2026-12-29T06:31:59.919831+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/authorization.yaml

## Purpose
Declares the authorization rules and rule sets for the `personal-tokens` module. It defines who may list, create and revoke `PersonalToken` records, and bundles those rules into named sets that can be granted to roles.

## Key elements
- **`rules`** (all `subject: PersonalToken`, `module: personal-tokens`, `scope: tenant`):
  - `read`: list and read the caller's own tokens. It is limited by the condition `userId: $caller.id` and never returns a token's secret. `credential: false`.
  - `create`: make a personal token for one's own scripts. The token can hold only rules the person holds. It has `stepUp: critical` and no `credential: false`.
  - `delete`: revoke one's own token. The revoke is soft and immediate, and the row stays readable. Condition `userId: $caller.id`. `credential: false`.
  - `readAll`: list every person's tokens with the owner's name, and never a secret. `credential: false`.
  - `deleteAll`: revoke any person's token. The owner is mailed who did it. `credential: false`.
- **`sets`**:
  - `PersonalTokenOwn`: `read`, `create` and `delete` on `PersonalToken`.
  - `PersonalTokenDisplay`: `readAll:PersonalToken`.
  - `PersonalTokenManagement`: `deleteAll:PersonalToken`.

## Relationships
- Its neighbor `authorization-roles.yaml` sits in the same module. Presumably it maps roles to the sets defined here, but its content isn't shown, so that is not confirmed.

## Notes
- No token can manage tokens. Every rule except `create` is `credential: false`, so a token cannot hold it. `create` carries a `stepUp: critical` tier, so a token cannot hold it either.
- The step-up on `create` exists because a token outlives the session that made it, like an API key. Without it, a stolen access token could be turned into a long-lived credential.
- The "own" rules (`read`, `delete`) use the condition `userId: $caller.id`. The file's comments say the condition rides into the query.
- `readAll` and `deleteAll` are the staff doors. They have no conditions and cover every person's tokens.
- Rules are referenced in sets as `action:Subject`, for example `read:PersonalToken`.
