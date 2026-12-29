---
source: shared/rules/authorization-roles.root.yaml
source_sha256: f8b66e8bc302f2844566e79828cf9272ee641cc1ace4b80074138e86a894242e
context_sha256: 6f94a4788c060b2555f64a71e3427c328e7aeb22e6ef4ffef4a9a4af8ebc178d
generated_at: 2026-12-29T05:59:01.321868+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/authorization-roles.root.yaml

## Purpose
Root source for the preset roles every installation ships with, plus the audience sets that no module owns. `npm run regenerate` merges module contributions into `shared/rules/authorization-roles.generated.yaml`, which is committed byte-identical in the Node and PHP Laravel backends. Both seeders read it. This keeps the two backends producing the same product, not just agreeing on rules. The PHP side stores roles in a table via `spatie/laravel-permission`, and the Node side doesn't store them that way.

## Key elements
- **`version: 1`**: schema version.
- **`roles:`** is the list of stored roles. Each has `name`, `scope`, `title`, `description` and `sets`.
  - Tenant-scope staff roles:
    - `manager` and `editor` each list `TranslationDisplay` and `TranslationManagement`.
    - `support` and `moderator` have empty `sets`. Both touch only accounts with no staff role, and never a credential. `support` may correct a profile but may neither ban nor erase an account. `moderator` may ban and erase.
    - `admin` is the superuser for its own scope only. Its `sets` list is anchored as `&admin_sets`.
  - `system` is the principal for background and scheduled work. Its `sets` is the alias `*admin_sets`, and it has `assignable: false`.
  - Platform-scope role: `operator` has empty `sets`. It runs health, metrics and incidents, with IP addresses pseudonymised, and reads no one's data.
- **`audience:`** holds the computed, never-stored request audiences `guest`, `unverified` and `customer`. All three have empty `sets` in this file. Each is written out in full, with no inheritance.

## Relationships
- `src/modules/webhooks/authorization-roles.yaml` is a module-level file of the kind described in the header. A module's `authorization-roles.yaml` can add roles, grant its sets to a role or audience, and reword them. It is merged into the generated file. Deleting a module removes its grants and roles.
- `src/modules/access/openapi.yaml` is a graph neighbor, but this file's content doesn't reference it directly.
- Other files named in comments:
  - `authorization-keys.generated.yaml` holds the rules and sets.
  - `authorization.cases.yaml` is the shared test cases.
  - `tests/cross-cutting/authorization-keys.test.ts` (`isUnrestrictedRole`) enforces that `admin` lists every set the `customer` audience doesn't give.
  - `kernel/permissions.ts` holds `audienceOf` and `Caller.system`.
  - `docs/understand/authorization-model.md` and `docs/understand/authorization.md` are the docs.

## Notes
- A staff role is only a list of permission sets. It has no level or rank. A person holds at most one stored role per scope.
- Protection of people comes from the rule `assign:Role` (the `RoleManagement` set). Only its holder may assign a staff role or change an account that holds one.
- Every signed-in account is also a customer. The audience is computed per request (no session is `guest`, no `verifiedAt` is `unverified`, otherwise `customer`) and unioned with the staff role.
- API keys get the `guest` rules plus their own fixed rules. Personal tokens get the owner's current rules that the token also names, plus `guest`.
- There are no wildcards. Every set is listed by name, `admin` included. Whether a rule reads own rows or all rows depends on the rule's action (`read:Note` vs `readAll:Note`).
- A set that nothing lists grants nothing.
- The `system` audit label comes from the caller ID being the literal string `system`, not from holding the role. That is why the role is non-assignable.
- The `admin_sets` alias keeps `admin` and `system` from drifting apart.
- The `sets` lists in this file are currently minimal. Several roles' descriptions mention capabilities such as webhooks and notes, but no sets for them appear here. Presumably modules contribute them via `grants:`, though this file doesn't show that.
- Forks that want other roles edit this file or a module's `authorization-roles.yaml`, then regenerate.
