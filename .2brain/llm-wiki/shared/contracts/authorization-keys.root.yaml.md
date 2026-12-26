---
source: shared/contracts/authorization-keys.root.yaml
source_sha256: cdb9fcae905d908ba5c1ee677e0dc35e1d70aeb34139f295d6d87c4c9aefc7f7
context_sha256: 9095e4f91deb1d3d21b0082a3b0674afe0a630148c0e30a521a96869ca0e0194
generated_at: 2026-12-24T23:37:26.929848+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/authorization-keys.root.yaml

## Purpose
The root residual of the authorization contract: it holds the vocabulary and global settings for the permission model (rules, permission sets, roles). The file is shared byte-for-byte between `boilerplate-node-backend` and `boilerplate-php-laravel-backend`, and neither repo's formatter touches it. Per-module fragments supply the rules and sets, and `npm run regenerate` splices them in to produce the bundle. The file's rationale is that roles are data and permissions are code. A deployment can create roles at runtime, but it can't invent a rule.

## Key elements
- `version: 1`: contract version.
- `actions`: the declared action vocabulary: `read`, `create`, `update`, `delete`, `ban`, `assign`, `readAll`, `updateAll`, `deleteAll`, `write`. Modules append their own `actions:` at the `# %AUTHORIZATION_ACTIONS%` marker. There is no `manage` action and no wildcard.
- `implies`: `readAll` → `read`, `updateAll` → `update`, `deleteAll` → `delete`, `write` → `read`. This lets a single query serve both own-rows and staff holders.
- `scopes`: `tenant` and `platform`. A caller resolves to exactly one scope. A tenant rule can never be satisfied by a platform caller, nor a platform rule by a tenant caller.
- `stepUp`: re-authentication windows in seconds: `critical: 300`, `sensitive: 900`. A rule can carry `stepUp: critical | sensitive`. The environment variables `NODE_REAUTH_TIME_CRITICAL` and `NODE_REAUTH_TIME_SENSITIVE` override the defaults.
- Marker lines `# %AUTHORIZATION_ACTIONS%`, `# %AUTHORIZATION_RULES%` and `# %AUTHORIZATION_SETS%`: splice points for the generator.
- Comment-documented conventions (not YAML keys here):
  - Rule shape: id `<action>:<subject>`, unique.
  - `conditions`: they use only the `$caller.<field>` placeholder, and the field names are the model's own, not either backend's storage columns.
  - `credential: false` or `credential: { notFor: [...] }`.
  - `deletedAt: null` on narrow reads only.

## Relationships
- `src/modules/access/authorization.yaml` and `src/modules/notes/authorization.yaml` are per-module fragments. They own their rules, sets and extra `actions:`, which are spliced in at the markers. The comments use `readAll:Note` and `NoteDisplay` as examples.
- `shared/authorization-keys.generated.yaml` is the generated bundle. `npm run regenerate` builds it from this root plus the fragments, and `--check` (wired into `complete`) fails the build if it drifts.
- `shared/contracts/authorization-keys.kernel.yaml` is a sibling contract file. This file's content doesn't say how the two interact.

## Notes
- Don't add a verb, rule or set directly to the bundle. Introduce it in the owning module fragment. The app-level `core` rules live in this root residual.
- Excluded from formatting (see the exclusion in `.prettierignore`, as for `spectral.yaml`). Running a formatter would silently fork the shared artefact.
- Tenancy is never written in rules. The resolver injects `tenantId: $caller.tenantId` into every tenant-scope rule.
- Use the `All` verbs (`readAll`, `updateAll`, `deleteAll`) only for staff rules on subjects where customers or guests also hold a rule. Acts such as `create`, `assign` and `ban` stay plain.
- `write` is the customer's own-rows verb. It implies `read` but does not stand in for `update` or `delete`.
- Modules whose rows are only the caller's own things (e.g. `account`) deliberately have no staff rule.
