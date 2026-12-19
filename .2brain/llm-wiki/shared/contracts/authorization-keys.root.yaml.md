---
source: shared/contracts/authorization-keys.root.yaml
generated_at: 2026-12-19T06:09:57.795689+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/authorization-keys.root.yaml

## Purpose
This file is the shared, generated root of the permission model: the action vocabulary, scopes, step-up windows, and the splice markers for rules and permission sets. `npm run regenerate` builds the full bundle from this root residual plus one `authorization.yaml` fragment per owning module, and `--check` fails the build if the bundle drifts. The file is committed byte-identical in `boilerplate-node-backend` and `boilerplate-php-laravel-backend`.

## Key elements
- `version: 1`: schema version.
- `actions`: `read`, `create`, `update`, `delete`, `ban`, `assign`, `display`, `admin`. Module-declared actions are joined at `# %AUTHORIZATION_ACTIONS%`.
- `implies`: `display` implies `read`, and `admin` implies `update` and `delete`. The ability emits the implied rules beside the staff rule, so one query serves both the own-rows and staff cases.
- `scopes`: `tenant` and `platform`. A caller resolves to exactly one. The invariant is that a tenant rule is never satisfied by a platform caller, and a platform rule is never satisfied by a tenant caller.
- `stepUp`: `critical: 300` and `sensitive: 900` (seconds). A rule can carry `stepUp: critical | sensitive`, and `requirePermission` then demands a sign-in within that window. The `NODE_REAUTH_TIME_*` environment variables override the defaults. The comments say `npm run regenerate` generates a step-up file from these values rather than reading them at boot.
- Rule fields documented in comments: `action`, `subject`, `conditions`, `stepUp`, `credential: false`. A rule's id is `<action>:<subject>`.
- `# %AUTHORIZATION_RULES%` and `# %AUTHORIZATION_SETS%`: the markers where module fragments are spliced in.

## Relationships
- `src/modules/access/authorization.yaml` is a module fragment (the `access` module). Its rules, sets and `actions:` are spliced in at the markers. A verb, rule or set is introduced in its owning fragment, never directly in the bundle.
- `shared/contracts/authorization-keys.kernel.yaml` is a graph neighbor. Nothing in this file shows how the two interact.
- The comments also refer to `authorization-roles.yaml`, where roles list permission sets (and `admin` lists every set by name), and to `npm run gen:api`, which turns the joined vocabulary into a generated permission-vocabulary file and the frontend's copy. Neither is a graph neighbor of this file.

## Notes
- Don't edit it by hand for rules or sets. Edits go in the module fragment.
- It is excluded from the formatters (see `.prettierignore` and the formatter config) so the two repos don't fork its bytes.
- There is no wildcard: no `manage`, no `all`. `admin` gets its access by listing every set in `authorization-roles.yaml`.
- Roles are data and may be created at runtime. Rules are code and can't be invented by a deployment.
- Names carry no `self` or `any`. "Own rows" is a condition such as `userId: $caller.id`. Staff actions (`display`, `admin`) are what distinguish "every row" from the own-rows `read`, `update` and `delete`.
- `$caller.<field>` is the only placeholder grammar. Tenancy (`tenantId: $caller.tenantId`) is injected by the resolver and never written in a rule.
- Condition field names are the model's own, and each backend maps them to its columns. `deletedAt: null` belongs on narrow reads, not wide ones, so staff can still see soft-deleted rows.
- A rule can opt out of API-key minting with `credential: false`. Platform rules and rules with a `stepUp` tier are never mintable.
- `write` is deliberately absent, so create, update and delete stay separate rules.
