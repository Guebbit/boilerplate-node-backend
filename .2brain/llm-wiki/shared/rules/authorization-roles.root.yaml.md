---
source: shared/rules/authorization-roles.root.yaml
source_sha256: 07ecec51c3b66bcc1a9c3b75ea059356418eb64c2b77627e39b3820b4e0c13f2
context_sha256: d02df711f5460b398885d7272ba1e16895c58a02d9b3d3c61b3fd0b26b86c7c5
generated_at: 2026-12-24T23:27:17.343370+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/authorization-roles.root.yaml

## Purpose
This file is the hand-written root of the preset roles every installation ships with, plus the audience sets that no module owns. `npm run regenerate` merges module contributions into it and writes `shared/rules/authorization-roles.generated.yaml`. The generated file is committed byte-identical in the Node and PHP/Laravel backends, and both seeders read it. That keeps the two backends producing the same product and not just agreeing on rules. Deployments get these roles on day one and may edit them afterwards, so they are a starting point and not a schema.

## Key elements
- **`version: 1`**: schema version.
- **`roles:`**: stored staff roles. Each has `name`, `scope`, `title`, `description` and `sets`. A role is only a list of permission sets, with no level or rank. A person holds at most one stored role per scope.
  - `manager`, `editor`: tenant scope, each with `TranslationDisplay` and `TranslationManagement`.
  - `support`, `moderator`: tenant scope, with empty `sets`. Both touch accounts that have no staff role, and never a credential.
  - `admin`: tenant scope, unrestricted in its own scope only. It lists every set by name, and its list is anchored as `&admin_sets`.
  - `system`: tenant scope, `assignable: false`. It is the principal for background and scheduled work, and its `sets` reuse `*admin_sets` through a YAML alias.
  - `operator`: platform scope, with empty `sets`. It runs health, metrics and incidents, and holds no staff rule.
- **`audience:`**: `guest` (no session), `unverified` (session without `verifiedAt`) and `customer` (session with `verifiedAt`). Each has `title`, `description` and `sets`, all currently `[]`.

## Relationships
- **`shared/rules/authorization-roles.generated.yaml`**: the output of merging this root with each module's own `authorization-roles.yaml`. Modules can declare roles (`roles:`), grant their own sets to a role or audience (`grants:`) and word a role or audience (`describe:`). The generated file is flat, with no inheritance. Deleting a module removes its grants and roles from the output.

## Notes
- Audiences are never stored or granted. They are computed per request (the header names `audienceOf` for this) and unioned with the caller's staff role. Every signed-in account is therefore also a customer, and a staff role only adds staff rules.
- API keys act as themselves: the `guest` rules plus their own fixed rules. Personal tokens act as their owner, limited to the rules the token names, plus `guest`.
- There are no wildcards. Every set is listed by name, `admin` included. Whether a role reads its own rows or everyone's depends on the action in the rule (`read:Note` versus `readAll:Note`).
- A test (`isUnrestrictedRole`) refuses any declared rule that `admin`'s list omits. A set that nothing lists grants nothing.
- `assign:Role` (the `RoleManagement` set) protects people. Only its holder may hand out a staff role or change an account that holds one.
- The `system` audit label comes from the caller ID being the literal string `system`, not from holding the role. A real account granted that role would be an admin twin logged as `admin`.
- Audience roles are written out in full, not by inheritance, because the PHP twin must not need an inheritance rule that only one side implements.
- Apart from `admin`, the roles are demo personas that the demo exercises on every screen.
