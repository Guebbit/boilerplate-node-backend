---
source: shared/rules/authorization-roles.root.yaml
source_sha256: 576bc37adc4983ea306008a35c75388cc5e658ac874ba38fb067eee1f044d97b
context_sha256: d02df711f5460b398885d7272ba1e16895c58a02d9b3d3c61b3fd0b26b86c7c5
generated_at: 2026-12-14T10:22:06.215966+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/authorization-roles.root.yaml

## Purpose

Hand-written root of the authorization role catalogue. It defines the preset staff and platform roles every installation starts with, plus the computed `audience` roles (`guest`, `unverified`, `customer`). `npm run regenerate` merges per-module `authorization-roles.yaml` contributions into it to produce `shared/rules/authorization-roles.generated.yaml`. Both the Node and PHP/Laravel backends seed from that generated file, so the two implementations produce the same product, not just the same rule behaviour.

## Key elements

- `version: 1`: schema version.
- `roles:`: stored roles, each with `name`, `scope`, `title`, `description` and `sets` (a list of permission-set names).
  - Tenant-scope roles: `manager`, `support`, `editor`, `moderator`, `admin`, `system`.
  - Platform-scope role: `operator`.
  - Only `manager`, `editor` and `admin` list sets (`TranslationDisplay`, `TranslationManagement`) in this root. `support`, `moderator` and `operator` have empty `sets`.
- `admin`: the superuser, unrestricted in its own scope only. Its `sets` list is anchored as `&admin_sets`.
- `system`: the principal for background or scheduled work. Its `sets` reuse `admin`'s list via the alias `*admin_sets`. It has `assignable: false`.
- `audience:`: `guest`, `unverified` and `customer`, each with `title`, `description` and `sets`. All three have empty `sets` here.

## Relationships

- `shared/rules/authorization-roles.generated.yaml` is the merged output of this file plus module contributions (`roles:`, `grants:`, `describe:`). It is flat and has no inheritance. It is committed byte-identical in `boilerplate-node-backend` and `boilerplate-php-laravel-backend`, and both seeders read it.

## Notes

- Edit this file or a module's `authorization-roles.yaml`, not the generated file.
- A staff role is only a list of permission sets, with no level or rank. A person holds at most one stored role per scope. Protecting people is done by the rule `assign:Role` (the `RoleManagement` set), not by role ranking.
- Every signed-in account is also a customer. The audience is computed per request (no session is `guest`, no `verifiedAt` is `unverified`, `verifiedAt` set is `customer`) and unioned with the staff role. A staff role only adds rules. An API key gets the `guest` rules plus what it was minted with, never its minter's audience.
- There are no wildcards. Every set is listed by name, `admin` included. Whether a role reads its own rows or all rows is decided by the action of the rule inside the set (`read:Note` is own rows, `display:Note` is every row).
- `admin` must list every declared set that `customer` does not already give. A test (`isUnrestrictedRole`) rejects any declared rule the list omits.
- `system` must never be assigned to an account. The audit `system` label comes from the caller ID being the literal string `system`, not from holding the role. A real account holding it would be an admin twin logged as `admin`. Only `SYSTEM_ACTOR` uses it.
- `audience` roles are never stored or granted. They are written out in full so the PHP side needs no inheritance rule.
- Except for `admin`, the roles are demo personas, used so the demo exercises the permission model.
- Deployments may edit the roles after install. They are a starting point, not a schema.
