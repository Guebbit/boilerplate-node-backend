---
source: shared/rules/authorization-roles.generated.yaml
source_sha256: 0ef1ac60442cd4c737268b09e1c672e7793a783f51e42882b5f4872095e442a1
context_sha256: 13cc9dd051a24820c7d53acc597db24a503b34f2941da5fc2b38a05b4e6e3a22
generated_at: 2026-12-24T23:27:03.136407+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/authorization-roles.generated.yaml

## Purpose
The merged, flat list of preset roles and audience roles that every installation starts with. Both backends (`boilerplate-node-backend` and `boilerplate-php-laravel-backend`) read this one file, committed with identical bytes, so their seeders produce the same product. The keys and cases files make the two implementations agree on rules. Only the roles make them the same installation. It is generated, so don't edit it by hand.

## Key elements
- `version: 1`: schema version.
- `roles:` lists the stored staff roles. Each has `name`, `scope`, `title`, `description` and `sets`, which is a list of permission-set names.
  - `manager`, `editor`: `TranslationDisplay`, `TranslationManagement` and `NoteAuthoring`.
  - `support`: `NoteAuthoring`.
  - `moderator`: `NoteAuthoring` and `NoteDisplay`. The file calls it the read-only persona for other people's notes.
  - `admin`: `TranslationDisplay`, `TranslationManagement`, `NoteAuthoring` and `NoteManagement`. Its list is anchored as `&admin_sets`.
  - `system`: reuses `*admin_sets` and has `assignable: false`. It is the principal for background and scheduled work.
  - `operator`: scope `platform`, with `sets: []`. It runs the installation but holds no staff rule, so it reads no one's data.
  - All the others have scope `tenant`.
- `audience:` holds the computed, never-stored roles `guest`, `unverified` and `customer`. Each currently has `sets: []`.

## Relationships
- **`shared/rules/authorization-roles.root.yaml`**: the hand-edited source. `npm run regenerate` merges it with every module's own roles file into this file. The header text here is the root's header.
- **`shared/authorization-keys.generated.yaml`**: defines the rules and the sets that these roles name. A set that no role or audience lists grants nothing. The header says a cross-cutting test refuses declared rules that `admin`'s list omits.
- **`shared/cases/authorization.cases.yaml`**: makes the two implementations agree on rule behavior. This file supplies the roles that make them the same product.
- **`shared/scenarios/personas.generated.yaml`**: listed as a graph neighbor. The header says every role except `admin` is a demo persona run against every screen. The file doesn't show the link in detail.

## Notes
- Every set is named explicitly, `admin` included. There are no wildcards. Whether a rule reads own rows or all rows is set by the rule's action (`read:Note` is mine, `readAll:Note` is every row).
- A staff role is only a list of sets, with no level or rank. A person holds at most one stored role per scope. Protection of people comes from the `assign:Role` rule (the `RoleManagement` set).
- Every signed-in account is also a customer. The audience is computed per request (no session is `guest`, no `verifiedAt` is `unverified`, otherwise `customer`) and unioned with the staff role.
- API keys and personal tokens don't get the account's audience. An API key gets the `guest` rules plus its own fixed rules. A personal token gets the owner's current rules that it names, plus `guest`.
- `system` is the audit label only because the caller's ID is the literal `system` (`Caller.system` in `src/kernel/permissions.ts`), not because it holds this role. Granting the role to a real account would create an admin twin logged as `admin`.
- The roles are a starting point that a deployment may edit afterwards, not a fixed schema.
- A module that is deleted takes its grants and roles with it.
