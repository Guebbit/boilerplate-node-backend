---
source: src/modules/access/authorization.yaml
source_sha256: 00541d996fb9875b9c1ee415963434138889e7b688d2ad63c9763de2de641ba4
context_sha256: 50743b5d24b422e40a4efef9cbc215686064019a6f85733beeb54b65ac824e28
generated_at: 2026-12-14T11:05:54.858308+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/authorization.yaml

## Purpose
Declares the authorization rules and permission sets for the `access` module's role management. It defines a single permission, `assign:Role`, which protects people (staff accounts) rather than customer data, and bundles it into a permission set.

## Key elements
- **`rules` → `assign` / `Role`** (module `access`, scope `tenant`, `credential: false`): lets the holder hand a staff role to an account or take it away, and edit, ban or erase an account that already holds one. Described as held by administrators.
  - `stepUp: critical`: requires a fresh login at the same tier used for minting an API key.
  - `deniedCode: ROLE_MANAGEMENT_REQUIRED`: a caller without the permission gets this specific code instead of a bare `FORBIDDEN`.
- **`sets` → `RoleManagement`** (module `access`): a permission set that contains only `assign:Role`.

## Relationships
- `shared/contracts/authorization-keys.root.yaml` and `src/modules/access/authorization-roles.yaml` are graph neighbors. This file does not reference either by name, so no further interaction is visible here. The `module: access` and `assign:Role` identifiers suggest it feeds the shared authorization keys and that roles consume the `RoleManagement` set, but that is not stated in this file.

## Notes
- Other `users` rules change customers only. Only `assign:Role` covers accounts that already hold a staff role, so a moderator who may erase accounts cannot erase an administrator's.
- A role is just a bundle of permission sets. There is no level or rank.
