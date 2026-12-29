---
source: shared/contracts/authorization-keys.root.yaml
source_sha256: 9e9f127fabc46937b64275c47b28af30960b60b1a60c5ccc8e6abc99726f3633
context_sha256: 111614d89a1f69ac511a467c02988031db1ef0a166b77397722e60c0c096293e
generated_at: 2026-12-29T05:58:13.608189+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/authorization-keys.root.yaml

## Purpose
The root residual of the generated permission bundle. It declares the action vocabulary, implication map, scopes and step-up windows, and it holds the app-level `core` rules. `npm run regenerate` splices the full bundle from this file plus one fragment per module (`src/modules/<name>/authorization.yaml`). Rules, sets and verbs are introduced in the owning fragment, not in the bundle. `--check` (wired into `complete`) fails the build if the bundle drifts. The file is committed byte-identical in `boilerplate-node-backend` and `boilerplate-php-laravel-backend`.

## Key elements
- `version: 1`: schema version.
- `actions`: the declared verbs: `read`, `create`, `update`, `delete`, `ban`, `assign`, `readAll`, `updateAll`, `deleteAll`, `write`. `manage` is deliberately not declared. Module-specific actions are joined in at the `# %AUTHORIZATION_ACTIONS%` marker.
- `implies`: `readAll → read`, `updateAll → update`, `deleteAll → delete`, `write → read`. The ability emits each implied rule beside the declared one with its own conditions, so one query serves both staff and own-rows callers.
- `scopes`: `tenant` (content belonging to one tenant) and `platform` (shared operational data across tenants). A caller resolves to exactly one.
- `stepUp`: re-authentication windows in seconds, `critical: 300` and `sensitive: 900`. A rule opts in with `stepUp: critical | sensitive`.
- Markers `# %AUTHORIZATION_RULES%` and `# %AUTHORIZATION_SETS%`: splice points for module-owned rules and permission sets.
- Comment-documented rule fields, which are not declared in this file's own keys:
  - `conditions`: a filter fragment. Its only placeholder is `$caller.<field>`.
  - `credential`: `false` or `{ notFor: [api_key, personal_token] }`.
  - `stepUp`.
  - `subject`: the singular CASL subject type.

## Relationships
- `src/modules/access/authorization.yaml`: a module fragment of the kind this file is spliced with. Module `actions`, rules and sets are merged in at the markers.
- `shared/contracts/authorization-keys.kernel.yaml`: neighbor in the contracts directory. The content shown does not say how the two interact.
- `shared/contracts/openapi.root.yaml` and `shared/cases/authorization.cases.yaml`: listed as graph neighbors. The content shown does not describe an interaction with them.
- `authorization-roles.yaml`: roles list sets by name, and `admin` lists every set. Assignment validates against this file.
- Generated outputs: `npm run gen:api` produces `api.generated/permission-vocabulary.ts` (and the frontend's copy). `npm run regenerate` writes `src/kernel/step-up.generated.ts`.

## Notes
- Three layers: a rule is one `action` on one `subject`, with id `<action>:<subject>` (e.g. `readAll:Note`) and optional `conditions`. A permission set is a named bundle of rules per module. A role is a list of sets and nothing else. Guards ask only `(action, subject)`.
- The `All` suffix marks staff access to every row of a subject where customers also hold an own-rows rule. Plain verbs carry own-rows conditions (`userId: $caller.id`). Acts such as `assign` and `ban` stay plain.
- `write` is the customer's own add, change and remove, and it includes `read`. It never stands in for staff `update` or `delete`.
- Invariant: a tenant rule can never be satisfied by a platform-scope caller, and a platform rule can never be satisfied by a tenant-scope caller. Tenancy (`tenantId: $caller.tenantId`) is injected by the resolver and never written in rules.
- There is no wildcard (`manage` or `all`). `admin` holds everything by listing each set by name.
- Condition field names are the model's (`userId`, `active`), not either backend's column names. Each backend maps them to its own columns.
- `deletedAt: null` belongs on narrow reads only, so staff can still see soft-deleted rows. A rule that names a missing column makes the query throw.
- Rules with a `stepUp` tier, and platform rules, cannot be minted into credentials.
- Neither repo's formatter touches this file (excluded in `.prettierignore` and `dprint.json`). Edit the fragments and regenerate rather than hand-editing the bundle.
