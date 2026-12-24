---
source: shared/contracts/authorization-keys.root.yaml
source_sha256: cdb9fcae905d908ba5c1ee677e0dc35e1d70aeb34139f295d6d87c4c9aefc7f7
context_sha256: 3cf23fbd323f1ca39398c5b91cd7df297b2bd24ee41ab9448023c2f35197ee20
generated_at: 2026-12-24T23:25:37.714058+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/authorization-keys.root.yaml

## Purpose
The root residual of the permission-model contract: it holds the vocabulary, scopes, step-up tiers and design rules shared by every module, plus the app-level `core` rules. `npm run regenerate` splices it with one `src/modules/<name>/authorization.yaml` fragment per module to produce the bundle. It is committed byte-identical in `boilerplate-node-backend` and `boilerplate-php-laravel-backend`, so both backends share one permission model.

## Key elements
- `version: 1`: schema version.
- `actions`: the declared action vocabulary: `read`, `create`, `update`, `delete`, `ban`, `assign`, `readAll`, `updateAll`, `deleteAll`, `write`. Modules append their own actions at `# %AUTHORIZATION_ACTIONS%`. `manage` is deliberately not an action.
- `implies`: `readAll` → `read`, `updateAll` → `update`, `deleteAll` → `delete`, `write` → `read`. The ability emits each implied rule next to the declared one, so one query serves both staff and own-rows callers.
- `scopes`: `tenant` and `platform`. A caller resolves to exactly one, and a tenant rule can never be satisfied by a platform caller or the reverse.
- `stepUp`: re-authentication windows in seconds (`critical: 300`, `sensitive: 900`). A rule opts in with `stepUp: critical | sensitive`.
- Markers `# %AUTHORIZATION_ACTIONS%`, `# %AUTHORIZATION_RULES%` and `# %AUTHORIZATION_SETS%`: splice points where the generator inserts module content.
- Comment-documented rule fields, which hold no data in this file:
  - `conditions` (placeholder `$caller.<field>`, such as `userId: $caller.id` or `deletedAt: null`)
  - `credential: false` or `credential: { notFor: [api_key, personal_token] }`
  - `stepUp`

## Relationships
- `src/modules/notes/authorization.yaml` is a module fragment. Its actions, rules (such as `readAll:Note`) and sets (such as `NoteDisplay`) are spliced in at the markers.
- `shared/authorization-keys.generated.yaml` is the generated bundle built from this root plus all fragments. `--check` (wired into `complete`) fails the build if the bundle drifts from its sources.

## Notes
- Edit the fragments or this root, never the bundle. A verb, rule or set is introduced in its owning fragment.
- Formatters must skip this file (see the exclusion in `.prettierignore`), because two formatters over one shared artefact would silently fork it.
- Per the comments, `npm run gen:api` derives a permission vocabulary for the API and frontend from this file, and `regenerate` writes a step-up module from `stepUp`. Roles are listed in a separate roles file, which lists sets by name.
- The three layers are rule (`<action>:<subject>`, unique), permission set (a named bundle of rules per module) and role (a list of sets, with no level, rank or wildcard). Guards ask only `(action, subject)`.
- The `All` suffix marks staff reach over every row. The plain verb carries the own-rows or public condition.
- `write` is a customer-only verb and does not stand in for `update` or `delete`.
- Tenancy is not written in rules: the resolver injects `tenantId: $caller.tenantId` into every tenant-scope rule.
- Condition field names are the model's own. Each backend maps them to its columns.
- A rule with a `stepUp` tier, or a platform rule, can never be held by a credential.
- There is no wildcard. `admin` holds everything by listing every set by name in the roles file.
