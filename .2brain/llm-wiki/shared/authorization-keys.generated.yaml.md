---
source: shared/authorization-keys.generated.yaml
source_sha256: 4806bef133176e2e8305bb8775f35193a0a14c9806cc36bbda5b4d2d73f50287
context_sha256: 69e3940a73aacb0d2b3a2b25680e67c7136dbd519f4fb4d81cce278a86034a31
generated_at: 2026-12-19T04:34:42.111235+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/authorization-keys.generated.yaml

## Purpose
The generated bundle of every permission rule and permission set in the app. `npm run regenerate` splices it from one fragment per owning module (`src/modules/<name>/authorization.yaml`) plus a root residual for app-level `core` rules. `--check` (wired into `complete`) fails the build if the bundle drifts from those fragments. It is committed byte-identical in the Node backend repo (`boilerplate-node-backend`) and the Laravel backend repo (`boilerplate-php-laravel-backend`). Role assignment validates against it: roles are data, but permissions are code.

## Key elements
- `version: 1`: schema version of the file.
- `actions`: the action vocabulary: `read`, `create`, `update`, `delete`, `ban`, `assign`, `display`, `admin`. `manage` and `write` are deliberately absent. Each module's own `actions:` are joined in at a marker.
- `implies`: maps staff actions to the plain actions they also answer. `display` implies `read`. `admin` implies `update` and `delete`.
- `scopes`: `tenant` and `platform`. A caller resolves to exactly one.
- `stepUp`: re-auth windows in seconds, `critical: 300` and `sensitive: 900`. A rule may carry `stepUp: critical | sensitive`.
- `rules`: the rule list. Each rule has these fields:
  - `action`, `subject`, `module`, `scope` and `description`.
  - Optional `credential: false`, `conditions` and `stepUp`.
  - The id is `<action>:<subject>`, for example `display:Note`, and is unique.
  - Visible rules are the `core` ones, `read:Translation` and `update:Translation`, and the `notes` module's `read`, `create`, `update`, `delete`, `display` and `admin` on `Note`.
- Header comments also document the three layers (rule, permission set, role) and the `conditions` grammar.

## Relationships
- `shared/contracts/authorization-keys.root.yaml` and `shared/contracts/authorization-keys.kernel.yaml` sit in the contracts directory next to this file. The header names the root residual as an input to the splice, but the file doesn't show how these two contracts are used.
- `shared/cases/authorization.cases.yaml` and `shared/cases/permission-model-version.cases.yaml` are shared test cases for the authorization model and its version.
- `scripts/audit/tier-parity/tier-parity.ts` is an audit script that compares tiers. It is a graph neighbor of this file.
- `shared/contracts/openapi.root.yaml` is the OpenAPI root contract.
- The header says `npm run gen:api` turns the vocabulary into generated code, and that `npm run regenerate` writes a generated step-up file from `stepUp`. It also says roles list permission sets by name.

## Notes
- Don't edit it by hand. Add verbs, rules and sets in the owning module's fragment. Formatters are excluded via `.prettierignore`, because two formatters over one shared file would silently fork it.
- A rule nothing checks grants nothing, so deployments may create roles at runtime but may never invent rules.
- The one invariant: a tenant rule is never satisfied by a platform-scope caller, and a platform rule is never satisfied by a tenant-scope caller.
- There is no wildcard, no `self` or `any` in names, and no level or rank on roles. "Own rows" is a `conditions` entry (`userId: $caller.id`), and `display` and `admin` are the staff doors for every row.
- Conditions use field names from the model, not storage column names. Each backend maps them onto its own columns. The only placeholder grammar is `$caller.<field>`, with no expression language.
- `tenantId: $caller.tenantId` is injected by the resolver on every tenant-scope rule and is never written in the file.
- `credential: false` means an API key can't be minted with that rule. Rules with a `stepUp` tier, and platform rules, are never mintable either.
- `deletedAt: null` goes on narrow reads, not wide ones. Soft-deleted rows stay visible to staff who can restore them.
- Modules whose rows are only a user's own things, such as `account`, have no rules.
