---
source: shared/rules/authorization-roles.root.yaml
generated_at: 2026-12-14T07:32:25.257183+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/authorization-roles.root.yaml

## Purpose
This file is the hand-written root of the authorization role data. It defines the preset staff and platform roles every installation starts with, plus the computed `audience` roles (guest, unverified, customer). Modules add to it through their own `authorization-roles.yaml`, and `npm run regenerate` merges everything into `shared/rules/authorization-roles.generated.yaml`. Both the Node and PHP/Laravel backends seed from that generated file, so the two implementations produce the same product rather than just passing the same tests.

## Key elements
- `version: 1`: schema version.
- `roles:` is the list of stored roles. Each has `name`, `scope` (`tenant` or `platform`), `title`, `description` and `sets` (the permission sets it grants).
  - `manager`, `editor` and `admin` each list `TranslationDisplay` and `TranslationManagement`.
  - `support` and `moderator` have `sets: []`. Their descriptions say they touch only accounts with no staff role, and never a credential.
  - `admin` is the unrestricted superuser for its own scope. Its `sets` list is anchored as `&admin_sets`.
  - `system` is the principal for background and scheduled work. It reuses `*admin_sets` through a YAML alias and has `assignable: false`.
  - `operator` is the only `platform`-scope role. It has no sets and holds no staff rule, so it reads no one's data.
- `audience:` holds the per-request roles `guest`, `unverified` and `customer`. They are never stored or granted, and each has `title`, `description` and `sets` (currently all `[]`).

## Relationships
- `shared/rules/authorization-roles.generated.yaml` is the merged, flat output of this root plus module contributions (`roles:`, `grants:`, `describe:`). It is the file both backends read, and it is committed byte-identical in both repos. Edit this root or a module's `authorization-roles.yaml`, not the generated file.

## Notes
- A staff role is only a list of sets, with no level or rank. A person holds at most one stored role per scope. Protection of people comes from the `assign:Role` rule (`RoleManagement` set), not from role ranking.
- Every signed-in account is also a customer. The effective rules are the audience's sets plus the staff role's sets. An API key gets the `guest` rules plus what it was minted with.
- There are no wildcards. Every set is listed by name, `admin` included. Whether a role reads its own rows or all rows depends on the action in the rule, for example `read:Note` versus `display:Note`.
- `admin` and `system` must list every declared set the `customer` audience doesn't already give. A cross-cutting test (`isUnrestrictedRole`) rejects the file if a declared rule is omitted.
- The `system` role's audit label comes from the caller ID being the literal string `system`, not from holding the role. That is why it must never be assignable.
- The audience blocks are written out in full, with no inheritance, so the PHP side doesn't need an inheritance rule that only one backend implements.
- The preset roles are demo personas, except `admin`, and a deployment may edit them after install. Deleting a module removes its grants and roles.
- The header comments also reference other files (the keys file with rules and sets, a cases file, and the kernel permissions code). These are comment references only, not dependencies of this file.
