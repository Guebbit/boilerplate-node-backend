---
source: shared/authorization-keys.generated.yaml
source_sha256: 43f8c5364f425173b5dbf30624b7c6163d0e2b06a543db0354febd9b2a5fbf5f
context_sha256: 438b013d3e3299a8486cc870e69c243ca70e61dd4bf415c72fcbffb210cb5610
generated_at: 2026-12-24T23:23:51.313759+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/authorization-keys.generated.yaml

## Purpose
The single catalogue of every permission rule and permission set in the app. It is generated: `npm run regenerate` splices it from one fragment per owning module (`src/modules/<name>/authorization.yaml`) plus this root residual for app-level `core` rules. `--check` (wired into `complete`) fails the build if the bundle drifts. The file is committed byte-identical in the Node and Laravel backends, and both formatters exclude it so the two copies can't fork.

## Key elements
- **`version: 1`**: schema version of the file.
- **`actions`**: the action vocabulary: `read`, `create`, `update`, `delete`, `ban`, `assign`, `readAll`, `updateAll`, `deleteAll`, `write`. `manage` is deliberately absent, and there are no wildcards. Each module's own `actions:` are joined in at a marker.
- **`implies`**: `readAll`→`read`, `updateAll`→`update`, `deleteAll`→`delete`, `write`→`read`. This lets one query serve both own-rows and staff holders.
- **`scopes`**: `tenant` and `platform`. A caller resolves to exactly one.
- **`stepUp`**: re-authentication windows in seconds, `critical: 300` and `sensitive: 900`. A rule opts in with `stepUp: critical|sensitive`.
- **`rules`**: the rule list. Each rule has `action`, `subject`, `module`, `scope` and `description`, and may have `conditions`, `stepUp` or `credential`. Its id is `<action>:<subject>` and must be unique. The visible rules are `read:Translation` and `update:Translation`, both owned by `core` with tenant scope.
- Header comments also document the `credential` field (`false` or `{ notFor: [api_key | personal_token] }`) and the `conditions` grammar.

## Relationships
- `src/modules/notes/authorization.yaml` is a module fragment whose rules and actions are spliced into this bundle. `shared/contracts/authorization-keys.root.yaml` is the root residual that supplies the `core` rules. The header names the fragments and the residual as the generation inputs.
- `shared/rules/authorization-roles.generated.yaml` holds the roles (lists of permission sets). Sets are declared beside the rules and listed by roles there. Role assignment validates against this file.
- `shared/cases/authorization.cases.yaml` and `shared/cases/permission-model-version.cases.yaml` are shared test cases for the permission model that sits beside this file. I can't confirm from the visible content what each one asserts.
- `scripts/audit/spec-drift/SKILL.md`, `shared/contracts/openapi.root.yaml` and `src/modules/notes/openapi.yaml` are graph neighbours. The visible content doesn't state how they interact with this file.

## Notes
- **Don't edit by hand.** Introduce a verb, rule or set in the owning module's `authorization.yaml`, then regenerate.
- **Generated outputs:** `npm run regenerate` writes `src/kernel/step-up.generated.ts` from `stepUp`. `npm run gen:api` produces `api.generated/permission-vocabulary.ts` (and the frontend's copy) from the vocabulary.
- **Roles are data and permissions are code.** A deployment can create roles at runtime but cannot invent a rule.
- **`All` suffix** (`readAll`, `updateAll`, `deleteAll`) marks the staff door on subjects that also have own-rows rules. Plain `read` means "my rows" or public rows. Acts such as `create`, `assign` and `ban` stay plain.
- **`write`** is the customer's own add, change and remove, and it implies `read`. It never stands in for `update` or `delete`.
- **Core invariant:** a tenant rule can never be satisfied by a platform-scope caller, and a platform rule can never be satisfied by a tenant-scope caller.
- **Tenancy** (`tenantId: $caller.tenantId`) is injected by the resolver for tenant rules and is never written in the rules.
- **Conditions** use only `$caller.<field>` substitution, with no expression language. Field names are the model's own, and each backend maps them to its columns. `deletedAt: null` goes on narrow reads only, so staff can still see soft-deleted rows to restore them.
- **Credentials:** rules with a `stepUp` tier, and platform rules, can't be minted into API keys or personal tokens.
- **Modules with no rules** (for example `account`) are intentional. Own-rows data needs no staff rule.
