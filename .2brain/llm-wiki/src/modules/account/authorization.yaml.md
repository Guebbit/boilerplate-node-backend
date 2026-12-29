---
source: src/modules/account/authorization.yaml
source_sha256: d321f12dbc2079a8b5e6a95c8096c143e8808f5566d0b61c18413898e717a796
context_sha256: 1cc16ee87560d771e296a7465f0a2d276bb10a6ecaa32a22a6607dff4042ef5c
generated_at: 2026-12-29T06:16:05.088816+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/authorization.yaml

## Purpose
Declares the authorization rules and rule sets for the `account` module. It lets a caller read and change their own account, and nothing else, by pinning every query to the caller's own user id.

## Key elements
- **Rule `read:Account`**: action `read`, subject `Account`, scope `tenant`. It covers reading one's own profile, sessions, export status and the list of who opened one's data.
- **Rule `write:Account`**: action `write`, subject `Account`, scope `tenant`. It covers changing one's own profile, cancelling or resending an email change, and resending the verification mail.
- **Condition `userId: $caller.id`**: set on both rules. It is added to every query, so a token holding either rule reaches only its owner's rows.
- **Credential restriction `notFor: [api_key]`**: set on both rules. A personal token may hold them. A shop key may not, because a key is a machine and not the person.
- **Set `AccountOwn`**: bundles `read:Account` and `write:Account` as "Read and change one's own account."

## Relationships
- `src/modules/account/authorization-roles.yaml` is the sibling file in the same module. This file defines the rules and the `AccountOwn` set, and the roles file is the likely place they are granted. The content here doesn't show that link.
- `src/modules/audit-logs/openapi.yaml` is a graph neighbor. Nothing in this file refers to it directly.

## Notes
- Both rules have scope `tenant`, but the ownership restriction comes from the `userId` condition and not from the scope.
- Rules use the `action:Subject` shorthand when a set refers to them (`read:Account`, `write:Account`).
