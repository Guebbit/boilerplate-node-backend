---
source: shared/rules/authorization-roles.root.yaml
source_sha256: f8b66e8bc302f2844566e79828cf9272ee641cc1ace4b80074138e86a894242e
context_sha256: cfa8d9761934a606ea8f4917c6fc152abb1beac5724042f53bedf2be5acaffe8
generated_at: 2026-12-29T05:12:03.198233+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/authorization-roles.root.yaml

## Purpose

This file is the hand-edited root of `shared/rules/authorization-roles.generated.yaml`. It defines the preset roles every installation ships with, plus the `audience` roles that describe what a request is before any staff role is added. Modules can extend it from their own `authorization-roles.yaml` by declaring roles, granting sets, or wording them. `npm run regenerate` merges these into a flat file with no inheritance. The generated file is committed byte-identical in the Node and PHP Laravel backends, and both seeders read it. This keeps the two backends producing the same product, because their role storage differs: PHP uses `spatie/laravel-permission` tables and Node does not.

## Key elements

- **`version: 1`**: schema version.
- **`roles:`**: the staff roles (`name`, `scope`, `title`, `description`, `sets`, and optionally `assignable`):
  - `manager` (tenant): `TranslationDisplay` and `TranslationManagement`.
  - `support` (tenant): no sets. Described as correcting profiles, touching only accounts with no staff role, and never a credential.
  - `editor` (tenant): `TranslationDisplay` and `TranslationManagement`.
  - `moderator` (tenant): no sets. Described as banning and erasing accounts, with the same limits as `support`.
  - `admin` (tenant): the unrestricted superuser within its own scope. Its sets list is anchored as `&admin_sets`.
  - `system` (tenant): `assignable: false`. It reuses the list via `*admin_sets`. It is the principal for background and scheduled work, and `SYSTEM_ACTOR` is its only caller.
  - `operator` (platform): runs health, metrics and incidents with IP addresses pseudonymised. It holds no staff rule, so it reads no one's data.
- **`audience:`**: `guest`, `unverified` and `customer`. These are never stored or granted. `kernel/permissions.ts#audienceOf` computes one per request. Each has `title`, `description` and `sets` (all currently empty).

## Relationships

- **`shared/contracts/authorization-keys.root.yaml`**: the sets named here (`TranslationDisplay`, `TranslationManagement`) are rule sets declared in the authorization-keys contract. The header says a set that no role lists grants nothing, and it refers to `authorization-keys.generated.yaml`'s closing note. The keys files define the rules and sets, and this file assigns the sets to roles and audiences.
- The header also names `authorization.cases.yaml` and `tests/cross-cutting/authorization-keys.test.ts` (`isUnrestrictedRole`). The test refuses any declared rule that the unrestricted role's list omits.

## Notes

- A staff role is only a list of permission sets, with no level or rank. A person holds at most one stored role per scope.
- Protection of people comes from the `assign:Role` rule (the `RoleManagement` set). Only its holder may hand out a staff role or change an account that holds one.
- Every signed-in account is also a customer. The effective rules are the audience's rules unioned with the staff role's.
- API keys and personal tokens do not inherit the creator's audience. An API key gets the `guest` rules plus its own fixed rules. A personal token gets the rules its owner holds now that the token also names, plus the `guest` rules.
- There are no wildcards. Every set is listed by name, `admin` included.
- `system` and `admin` share one parsed array through the YAML alias, so they cannot drift apart. The `system` audit label comes from the caller ID being the literal string `system` (`Caller.system`), not from holding the role.
- As written, the file lists only the two translation sets. The header says modules add the other grants through the generator.
- Edit this root file or a module's `authorization-roles.yaml`, then run `npm run regenerate`. Don't edit the generated file directly.
