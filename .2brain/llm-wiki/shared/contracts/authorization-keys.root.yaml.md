---
source: shared/contracts/authorization-keys.root.yaml
source_sha256: 9e9f127fabc46937b64275c47b28af30960b60b1a60c5ccc8e6abc99726f3633
context_sha256: c8362eb19f82f85ab69fbde11c4287bc3d7c7df11469ecd2b5f636119501bfb2
generated_at: 2026-12-29T05:11:18.427335+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/authorization-keys.root.yaml

## Purpose
The root residual of the shared permission bundle: it defines every permission rule and permission set that exists, along with the vocabulary around them (actions, implications, scopes, step-up tiers). The final bundle is generated. `npm run regenerate` splices this file together with one `src/modules/<name>/authorization.yaml` fragment per owning module. This file itself holds the app-level `core` rules and the markers where fragments are joined. The same bytes are committed in `boilerplate-node-backend` and `boilerplate-php-laravel-backend`.

## Key elements
- **`version: 1`**: schema version.
- **`actions`**: the declared action vocabulary: `read`, `create`, `update`, `delete`, `ban`, `assign`, `readAll`, `updateAll`, `deleteAll`, `write`. Each module's own `actions:` are joined in at `# %AUTHORIZATION_ACTIONS%`.
- **`implies`**: `readAll` → `read`, `updateAll` → `update`, `deleteAll` → `delete`, `write` → `read`. The ability emits each implied rule beside the declared one, with its own conditions.
- **`scopes`**: `tenant` (content belonging to one tenant) and `platform` (shared operational data across tenants).
- **`stepUp`**: the re-authentication window in seconds: `critical: 300`, `sensitive: 900`. A rule can carry `stepUp: critical | sensitive`. `npm run regenerate` writes `src/kernel/step-up.generated.ts` from it.
- **Markers**: `# %AUTHORIZATION_ACTIONS%`, `# %AUTHORIZATION_RULES%` and `# %AUTHORIZATION_SETS%` are where module fragments are spliced in.
- **Comment-documented rule fields**: `conditions` (with the `$caller.<field>` placeholder), `credential` (`false` or `{ notFor: [...] }`), `stepUp`, and `subject` (the singular CASL type).

## Relationships
- `shared/rules/authorization-roles.root.yaml`: roles are defined there as lists of the permission sets declared here. Assignment validates against this file. `admin` holds everything by naming every set in the roles file. A new module's sets must be added there by hand.
- `npm run gen:api` turns the vocabulary into `api.generated/permission-vocabulary.ts` and the frontend's copy.
- `--check` (wired into `complete`) fails the build if the bundle drifts from the fragments.

## Notes
- **Don't add rules, verbs or sets here.** They are introduced in the owning module's fragment. This file is only the root residual for `core`.
- **No formatter touches it.** It is excluded in `.prettierignore` / `dprint.json`, because two formatters over one shared artefact would fork it silently.
- **Three layers**: a rule is one `action` on one `subject`, with the id `<action>:<subject>`, and no two rules share an id. A permission set bundles rules per module. A role is a list of sets and nothing else. Guards ask `(action, subject)` only.
- **No wildcard.** `manage` and `all` do not exist. This is deliberate: a wildcard would make a subject's write rules reachable through a route that asks only for a wide read.
- **Scope invariant**: a tenant rule can never be satisfied by a platform-scope caller, and a platform rule can never be satisfied by a tenant-scope caller. A caller resolves to exactly one scope.
- **`All` suffix = staff door.** Own-rows access is a condition (`userId: $caller.id`) on the plain verb. `readAll`, `updateAll` and `deleteAll` are added only on subjects where customers or guests also hold a rule. Acts such as `create`, `assign` and `ban` stay plain.
- **`write`** is the customer's own add, change and remove, and it implies `read`. It never stands in for staff `update` or `delete`.
- **Conditions** use field names from the model, not the storage columns. Each backend maps them onto its own columns. The only placeholder grammar is `$caller.<field>`, and there is no expression language.
- **Tenancy** (`tenantId: $caller.tenantId`) is injected by the resolver for every tenant-scope rule. It is never written in the rules.
- **`deletedAt: null`** goes on narrow reads only, not on staff reads, so staff can still see and restore soft-deleted rows. Use it only where the table has that column.
- **`credential`**: rules with a `stepUp` tier, and platform rules, can never be minted into an API key or personal token.
- **Modules with no staff rule** (for example `account`) are intentional. They may still declare own-rows `read` and `write` rules.
