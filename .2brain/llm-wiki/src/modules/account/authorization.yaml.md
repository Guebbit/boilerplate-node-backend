---
source: src/modules/account/authorization.yaml
source_sha256: d321f12dbc2079a8b5e6a95c8096c143e8808f5566d0b61c18413898e717a796
context_sha256: b0344aea507aa689210f4866d5d70c7ec0f7162c64a0cb3ebfd8747e8844b80f
generated_at: 2026-12-24T23:51:45.214239+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/authorization.yaml

## Purpose
Declares the authorization rules and rule set for the `account` module. The rules let a caller read and change their own account, and only that account.

## Key elements
- **Rule `read:Account`**: `action: read`, `subject: Account`, `module: account`, `scope: tenant`. Covers one's own profile, sessions, export status and the list of who opened one's data.
- **Rule `write:Account`**: `action: write`, same subject, module and scope. Covers changing one's own profile, cancelling or resending an email change, and resending the verification mail.
- **`conditions: userId: $caller.id`** (both rules): adds the caller's id to every query, so a token reaches only its owner's rows.
- **`credential: notFor: [api_key]`** (both rules): excludes API keys. A personal token may hold these rules, but a shop key may not, because a key is a machine and not the person.
- **Set `AccountOwn`** (module `account`): bundles `read:Account` and `write:Account` as "Read and change one's own account."

## Relationships
- `src/modules/account/authorization-roles.yaml` is the sibling file in the same module. It sits next to this one in the dependency graph, and the `AccountOwn` set is the natural unit for it to reference. The content here doesn't show how it does so.
- `shared/authorization-keys.generated.yaml` is a generated file that sits next to this one in the graph. The content here doesn't show how the two connect.
- `src/modules/audit-logs/module.ts` and `src/modules/audit-logs/openapi.yaml` are graph neighbors. The content here shows no direct interaction with them.

## Notes
- Rules are referenced inside sets by `action:Subject` strings, such as `read:Account`.
- Both rules use `scope: tenant`, and the `userId` condition narrows access further to the single caller.
