---
source: shared/rules/authorization-roles.root.yaml
source_sha256: 576bc37adc4983ea306008a35c75388cc5e658ac874ba38fb067eee1f044d97b
context_sha256: d02df711f5460b398885d7272ba1e16895c58a02d9b3d3c61b3fd0b26b86c7c5
generated_at: 2026-12-19T04:36:49.760882+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/authorization-roles.root.yaml

## Purpose
The hand-written root of the authorization role model. It defines the preset staff roles every installation starts with, plus the `audience` roles (`guest`, `unverified`, `customer`) that no module owns. Modules add their own roles, grants and descriptions from their own folders. `npm run regenerate` merges everything into `authorization-roles.generated.yaml`. That generated file is committed byte-identical in the Node and PHP Laravel backends, and both seeders read it. This keeps the two backends producing the same product rather than just passing the same tests.

## Key elements
- **`version: 1`**: schema version.
- **`roles:`** list of stored staff roles. Each has `name`, `scope`, `title`, `description` and `sets` (a list of permission-set names). A role is only a list of sets, with no level or rank.
  - `manager`, `editor` (tenant): both list `TranslationDisplay` and `TranslationManagement`.
  - `support`, `moderator` (tenant): `sets: []`. Their descriptions say they touch accounts with no staff role only, and never a credential.
  - `admin` (tenant): the superuser. Every set the `customer` audience doesn't already give is listed by name, with no wildcard. The list is anchored as `&admin_sets`.
  - `system` (tenant): `assignable: false`. It reuses `*admin_sets` through a YAML alias. It is the principal for background and scheduled work.
  - `operator` (scope `platform`): runs the installation (health, metrics, incidents). It holds no staff rule, so it reads no one's data.
- **`audience:`** computed per request, never stored or granted:
  - `guest`: no session.
  - `unverified`: a session without `verifiedAt`.
  - `customer`: a session with `verifiedAt`.
  - All three currently have `sets: []`.

## Relationships
- **`authorization-roles.generated.yaml`**: the merge output of this file and the modules' role files. It is flat, with no inheritance. Edit this root or the module files and regenerate. Don't edit the generated file by hand.

## Notes
- A caller's effective rules are the audience's plus the staff role's. So staff also get customer rules, and a staff role only adds to them. An API key gets the `guest` rules plus what it was minted with.
- A person holds at most one stored role per scope. Protection of people comes from the `assign:Role` rule (the `RoleManagement` set), not from role ranking.
- A set that no role lists grants nothing. Adding a set means listing it for `admin`.
- The `system` role is not what makes audit entries say `system`. That label comes from the caller ID being the literal string `system`. A real account holding this role would be an admin twin logged as `admin`.
- The preset roles are demo personas that the demo exercises on every screen. A deployment may edit them afterwards, because they are a starting point and not a schema.
- A deleted module takes its grants and roles with it.
