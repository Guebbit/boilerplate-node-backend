---
source: shared/contracts/authorization-keys.root.yaml
source_sha256: 807a715b95dca9d0e3b78e26b6369090e807bf8d52e4104306c7ccce8cccd9dd
context_sha256: 19bccb86b8f95e2b1bf3dfa1fe70d90d0e6a70b58cc9f4c4c8741981a580021b
generated_at: 2026-12-14T07:30:51.935929+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/authorization-keys.root.yaml

## Purpose
The root residual of the permission contract: it holds everything that is not owned by a single module (the version, the action vocabulary, `implies`, scopes, step-up windows, and the app-level `core` rules). It is spliced together with per-module fragments (`src/modules/<name>/authorization.yaml`) by `npm run regenerate` to produce the full bundle of every permission rule and permission set. The same bytes are committed in the Node and PHP/Laravel backends, and the file is excluded from both formatters to avoid a silent fork.

## Key elements
- `version: 1`: contract version.
- `actions`: the declared verbs: `read`, `create`, `update`, `delete`, `ban`, `assign`, `display`, `admin`. Modules append their own at the `# %AUTHORIZATION_ACTIONS%` marker. `write` and `manage` are deliberately absent.
- `implies`: `display` implies `read`. `admin` implies `update` and `delete`. This lets one query serve both the staff and own-rows readings.
- `scopes`: `tenant` and `platform`. A caller resolves to exactly one.
- `stepUp`: the tier windows in seconds (`critical: 300`, `sensitive: 900`). A rule may carry `stepUp: critical | sensitive`.
- Markers `# %AUTHORIZATION_RULES%` and `# %AUTHORIZATION_SETS%`: splice points for module-owned rules and permission sets.
- Comment-documented rule schema (the file declares none of these itself):
  - Rule: one `action` on one `subject`, with id `<action>:<subject>`.
  - `conditions`: a filter fragment. The only placeholder grammar is `$caller.<field>`.
  - `credential: false`: the rule cannot be minted into an API key.
  - `stepUp`: the re-authentication tier a rule demands.

## Relationships
- `shared/authorization-keys.generated.yaml` is the generated bundle. `npm run regenerate` produces it from this root file plus the module fragments, and `--check` (wired into `complete`) fails the build if it drifts.
- `shared/contracts/authorization-keys.kernel.yaml` is a sibling contract in the same directory. The file's content does not describe how the two interact.

## Notes
- Edit fragments, not the bundle. Verbs, rules and sets are introduced in the owning module's fragment.
- Roles are data and permissions are code. Roles may be created at runtime, but rules may not. Roles are defined in a separate file (`authorization-roles.yaml`) as lists of sets, and `admin` lists every set by name.
- Downstream generation: `npm run gen:api` turns the joined vocabulary into a generated TypeScript permission vocabulary, and `regenerate` writes a generated step-up TypeScript file from `stepUp`.
- Invariant: a tenant rule can never be satisfied by a platform-scope caller, and vice versa. A platform operator is not a super-member.
- Rule and set names carry no `self` or `any`. "Own rows" is a condition (`userId: $caller.id`), and the action distinguishes staff access from own-rows access.
- `tenantId: $caller.tenantId` is injected by the resolver on every tenant-scope rule and is never written in the file.
- Condition field names are the model's (`userId`), not either storage's. Each backend maps them to its own columns.
- `deletedAt: null` goes on narrow reads only, so staff who can restore a row still see it.
- Modules whose rows are only the caller's own things (e.g. `account`) have no rules.
- There is no wildcard action. `admin` holds every set by name, so a new set must be added to the roles file.
- Rules with a `stepUp` tier, and platform rules, can never be minted into API keys.
