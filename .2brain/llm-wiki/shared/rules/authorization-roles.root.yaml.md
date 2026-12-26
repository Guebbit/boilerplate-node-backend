---
source: shared/rules/authorization-roles.root.yaml
source_sha256: 07ecec51c3b66bcc1a9c3b75ea059356418eb64c2b77627e39b3820b4e0c13f2
context_sha256: d02df711f5460b398885d7272ba1e16895c58a02d9b3d3c61b3fd0b26b86c7c5
generated_at: 2026-12-24T23:38:30.419537+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/authorization-roles.root.yaml

## Purpose
The hand-written root of the preset authorization roles that every installation ships with, plus the audience sets that no module owns. Modules add roles, grants and descriptions from their own `authorization-roles.yaml`. `npm run regenerate` merges those into `shared/rules/authorization-roles.generated.yaml`. That file is flat, has no inheritance, and is committed byte-identical in the Node and PHP Laravel backends. Both seeders read it, so the two backends produce the same installation, not just the same rule behavior. The roles are a starting point that a deployment may edit afterwards.

## Key elements
- `version: 1`: format version.
- `roles:`: stored staff roles. Each has `name`, `scope`, `title`, `description` and `sets`, and optionally `assignable`.
  - `manager` (tenant): `TranslationDisplay`, `TranslationManagement`.
  - `support` (tenant): no sets. Can correct profiles, but cannot ban or erase accounts and never touches a credential.
  - `editor` (tenant): `TranslationDisplay`, `TranslationManagement`.
  - `moderator` (tenant): no sets. Can ban and erase accounts, but never touches a credential.
  - `admin` (tenant): unrestricted within its own scope. It lists every set the `customer` audience does not already give, and its list is anchored as `&admin_sets`.
  - `system` (tenant): `assignable: false`. It reuses the admin list through the alias `*admin_sets`. It is the principal for background and scheduled work.
  - `operator` (platform scope): no sets. It runs the installation (health, metrics, incidents) and holds no staff rule, so it reads no one's data.
- `audience:`: `guest`, `unverified` and `customer`. All three currently have `sets: []`, and each has a title and description.

## Relationships
- It is the root input for `shared/rules/authorization-roles.generated.yaml`. The generator merges module-declared `roles`, `grants` and `describe` entries into it. Deleting a module removes that module's grants and roles from the generated output.
- The Node and PHP backends read the generated file, not this one.

## Notes
- A staff role is only a list of permission sets, with no level or rank. A person holds at most one stored role per scope.
- The `assign:Role` rule (the `RoleManagement` set) protects people. Only its holder may hand out a staff role or change an account that holds one. Staff without it can change accounts with no staff role only.
- Audiences are computed per request and never stored or granted. A request with no session is `guest`. A session without `verifiedAt` is `unverified`. A session with `verifiedAt` is `customer`. The audience's sets are unioned with the staff role's, so every signed-in account is a customer too.
- An API key gets the `guest` rules plus its own fixed rules, not the audience of the account that created it. A personal token gets the rules its owner holds right now that the token also names, plus the `guest` rules.
- Sets are listed by name and there are no wildcards. Whether a rule reads own rows or all rows depends on the rule's action (`read:Note` vs `readAll:Note`).
- The `admin` and `system` lists share one parsed array through the YAML anchor, so they cannot drift apart. A test refuses any declared rule that the unrestricted role's list omits.
- `system` must never be granted to a real account. The audit label `system` comes from the caller ID being the literal string `system`, not from holding this role.
- `audience` is written out in full, with no inheritance, so the PHP side needs no inheritance rule that only one backend implements.
