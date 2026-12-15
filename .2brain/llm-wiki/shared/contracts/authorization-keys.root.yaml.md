---
source: shared/contracts/authorization-keys.root.yaml
generated_at: 2026-12-14T10:20:36.924764+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/authorization-keys.root.yaml

## Purpose

The root residual of the generated "authorization keys" contract: the single vocabulary of permission rules, permission sets, actions and scopes. `npm run regenerate` splices it together with one fragment per owning module to produce the bundle. It holds the app-level (`core`) rules and the shared vocabulary. Rules and sets are never introduced directly in the bundle, and `--check` (wired into `complete`) fails the build if the bundle drifts from its sources. It is committed byte-identical in `boilerplate-node-backend` and `boilerplate-php-laravel-backend`, and is excluded from both repos' formatters.

## Key elements

- `version: 1`: contract version.
- `actions`: the declared verbs: `read`, `create`, `update`, `delete`, `ban`, `assign`, `display`, `admin`. The marker `# %AUTHORIZATION_ACTIONS%` is where module-declared actions are joined in. `manage` and `write` are deliberately absent.
- `implies`: staff action to plain actions it also answers (`display` → `read`; `admin` → `update`, `delete`). This lets one query serve both the own-rows and the staff rule.
- `scopes`: `tenant` and `platform`. A caller resolves to exactly one.
- `stepUp`: re-authentication windows in seconds (`critical: 300`, `sensitive: 900`). A rule may carry `stepUp: critical | sensitive`, which `requirePermission` enforces. `npm run regenerate` writes a generated step-up source file from it.
- Markers `# %AUTHORIZATION_RULES%` and `# %AUTHORIZATION_SETS%`: splice points for module-owned rules and permission sets. No rules or sets are written in this file itself.
- Comment-documented rule fields (no values defined here):
  - `conditions`: ABAC filters, with `$caller.<field>` as the only placeholder.
  - `credential: false`: the rule cannot be minted into an API key.
  - `stepUp`: the rule's re-authentication tier.

## Relationships

- `src/modules/access/authorization.yaml` is one of the per-module fragments (`src/modules/<name>/authorization.yaml`) whose actions, rules and sets are spliced into this file's markers.
- `shared/contracts/authorization-keys.kernel.yaml` is a graph neighbor, but the file content shows no explicit interaction with it.
- Roles are defined elsewhere and list sets by name. `npm run gen:api` turns the regenerated result into a generated permission vocabulary (and the frontend's copy).

## Notes

- Roles are data and permissions are code. A deployment can create roles at runtime but cannot invent a rule.
- Model: rule (`<action>:<subject>`, unique id), then permission set, then role (a list of sets only; no level, rank or wildcard). Guards ask `(action, subject)` only.
- Do not use `self` or `any` in names. "Own rows" is a condition such as `userId: $caller.id`. `display` and `admin` are the staff doors over `read` and `update`/`delete`.
- Invariant: a tenant rule is never satisfied by a platform-scope caller, and vice versa. A platform operator is not a super-member.
- Tenancy (`tenantId: $caller.tenantId`) is injected by the resolver on every tenant-scope rule and is never written in rules.
- Rules with a `stepUp` tier, and platform rules, are never mintable as API keys.
- `deletedAt: null` belongs on narrow reads, not wide staff reads, so staff can still see and restore soft-deleted rows.
- Condition field names are the model's own. Each backend maps them to its own columns, for example `userId` to `user_id`.
- There is no wildcard. `admin` holds everything by listing every set by name in the roles file, so a new set must be added there explicitly.
- Edit the module fragments, not the generated bundle. Keep the file out of formatters.
