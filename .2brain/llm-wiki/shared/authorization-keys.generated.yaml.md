---
source: shared/authorization-keys.generated.yaml
source_sha256: 4806bef133176e2e8305bb8775f35193a0a14c9806cc36bbda5b4d2d73f50287
context_sha256: a702740b635bacbdeb6de6bae017b0c864d675fbcc9c9423c26785e425c4cfd2
generated_at: 2026-12-14T07:28:11.983854+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/authorization-keys.generated.yaml

## Purpose
The single bundle of every permission rule and permission set in the app. It is generated: `npm run regenerate` splices it from one fragment per owning module (`src/modules/<name>/authorization.yaml`) plus a root residual for app-level `core` rules. It is committed with identical bytes in `boilerplate-node-backend` and `boilerplate-php-laravel-backend`, so both backends share one authorization vocabulary. Roles are data and permissions are code: a deployment may create roles at runtime but cannot invent a rule.

## Key elements
- **`version`**: schema version (`1`).
- **`actions`**: the action vocabulary: `read`, `create`, `update`, `delete`, `ban`, `assign`, `display`, `admin`. `manage` and `write` are deliberately absent, and there is no wildcard. `ban`, `assign`, `display` and `admin` are additions beyond CRUD.
- **`implies`**: staff actions that also answer plain ones. `display` implies `read`. `admin` implies `update` and `delete`.
- **`scopes`**: `tenant` and `platform`. A caller resolves to exactly one. A tenant rule can never be satisfied by a platform-scope caller, and the reverse also holds.
- **`stepUp`**: re-authentication windows in seconds (`critical: 300`, `sensitive: 900`). A rule can carry `stepUp: critical | sensitive`, and `requirePermission` enforces it.
- **`rules`**: the rule list. Each rule has `action`, `subject`, `module`, `scope` and `description`. It may also have `conditions` and `credential: false`. Its id is `<action>:<subject>`, for example `display:Note`, and ids are unique.
  - Visible rules cover `Translation` (`read` and `update`, owned by `core`, tenant scope) and the `Note` family from `notes` (`read`, `create`, `update`, `delete`, `display`, `admin`).
- **Conditions**: a filter fragment such as `userId: $caller.id`. `$caller.<field>` is the only placeholder grammar. `deletedAt: null` appears on narrow reads of soft-deletable subjects.
- **`credential`**: `credential: false` means an API key cannot be minted with the rule. Rules with a `stepUp` tier and all platform rules are also never mintable.

## Relationships
- `shared/contracts/authorization-keys.kernel.yaml` and `shared/contracts/authorization-keys.root.yaml` sit alongside the module fragments as the contract inputs for this bundle. The header only states that the bundle is spliced from module fragments plus a root residual.
- `shared/cases/authorization.cases.yaml` and `shared/cases/permission-model-version.cases.yaml` hold the shared test cases for this permission model and its version.
- `scripts/audit/tier-parity/tier-parity.ts` and `scripts/audit/spec-drift/SKILL.md` are audit tooling that checks the shared artefacts against each backend.
- `shared/contracts/openapi.root.yaml` is the neighbouring API contract.

## Notes
- Do not edit the bundle directly. Introduce a verb, rule or set in its owning module fragment. `regenerate --check` (wired into `complete`) fails the build on drift.
- No formatter may touch it. It is excluded from the formatters' configuration (`.prettierignore` and a dprint exclusion), because two formatters over one shared artefact would silently fork it.
- Roles are listed separately from this file. They are lists of permission sets and carry no level, rank or wildcard.
- The vocabulary and step-up windows feed generated code: `npm run regenerate` writes a step-up file from `stepUp`, and `npm run gen:api` generates a permission-vocabulary file, plus a copy for the frontend.
- Names never contain `self` or `any`. "Own rows" is a `conditions` entry, and the action distinguishes staff doors (`display`, `admin`) from own-row verbs.
- Tenancy is never written in a rule. The resolver injects `tenantId: $caller.tenantId` into every tenant-scope rule.
- Condition field names are the model's own (`userId`). Each backend maps them onto its own column names.
- A guard asks only `(action, subject)`. Rule and set names never appear in routes.
- `deletedAt: null` goes on narrow reads only, so staff can still see and restore soft-deleted rows.
