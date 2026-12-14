---
source: src/kernel/permissions.ts
source_sha256: 9b7da6373344ef3241a88d9ea74acd1849c9571baac416e1efb6623288dbc120
context_sha256: a561aa280cccad95537c47f8202d518c35271c0d0dffe840522d73bf65e4e10a
generated_at: 2026-12-14T08:09:31.158599+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/permissions.ts

## Purpose
Loads and validates the declared authorization vocabulary from two shared YAML artefacts (`shared/authorization-keys.generated.yaml` and `shared/rules/authorization-roles.generated.yaml`), which the PHP twin reads identically. It models a CanCan/Solidus-style three-layer scheme: a rule is one action on one subject, a set is a named bundle of rules, and a role is a list of sets. Roles are data, but permissions are code: a deployment cannot invent rules. The files are read once at import, so a malformed file fails at boot rather than on a request.

## Key elements
- `ruleId(action, subject)`: builds the canonical `<action>:<subject>` rule id (e.g. `display:Note`). Every list of rules uses this spelling.
- `PermissionRule`: a declared rule with `module`, `subject`, `action`, `scope` and `description`. It also has optional `stepUp` (a tier requiring a recently proved session), `conditions` (an ABAC filter fragment with `$caller.<field>` substitution), `deniedCode` (a custom `errors[].code` for a refusal) and `credential` (`false` means it can't be minted into an API key).
- `PermissionSet`: a named bundle of rule ids, owned by a module.
- `PresetRole`: a seeded role with `name`, `scope`, `sets`, the expanded `permissions`, and optional `assignable` (`false` for `system`).
- `AUDIENCE_NAMES` / `AudienceName` / `AudienceRole`: the three audience roles (`guest`, `unverified`, `customer`). They are never stored or granted. `audienceOf` picks one per request from the session and the account's `verifiedAt` (referenced in docs; not shown in the visible portion).
- `keysDocumentSchema` and `rolesDocumentSchema`: exported Zod schemas for the two YAML files. They are exported so unit tests can check malformed fixtures. The keys schema's `superRefine` rejects any `implies` entry that names an action missing from `actions:`. The roles schema's `audience` block is a strict object built from `AUDIENCE_NAMES`.
- Re-exported types from `@api/permission-vocabulary`: `ActionOn`, `PermissionAction`, `PermissionRuleId`, `PermissionSetName`, `PermissionSubject` and `StepUpTier`.
- `SHARED`: the repo-root `shared/` directory path. It is followed by a helper that parses a shared file against a schema and reports the file and path on failure.
- `assertDeclared` is named in the module docs as the enforcement point that stops deployments from inventing rules.

## Relationships
- Imports `DEPLOYMENT_TENANT_ID` from `@kernel/access/tenant`.
- Imports the `AuthContext`, `AuthorizationScope`, `Caller`, `CallerContext`, `PlatformCaller` and `TenantCaller` types from `@types` (`src/types`).
- Takes its vocabulary lists (`AUTHORIZATION_SCOPES`, `PERMISSION_ACTIONS`, `PERMISSION_SET_NAMES`, `PERMISSION_SUBJECTS`, `STEP_UP_TIERS`) from the generated `@api/permission-vocabulary`.
- The remaining neighbors (`src/kernel/ability.ts`, `src/kernel/access/query.ts`, `src/kernel/middlewares/authorizations.ts`, `src/kernel/staff-read.ts`, `src/kernel/config.ts`, the `scripts/contracts` and `scripts/docs` generators, and the contract and cross-cutting tests) are linked through the dependency graph. The visible portion of the file doesn't show how they interact with it.

## Notes
- Don't add runtime validation of `deniedCode` here. It is checked against the generated error-code catalogue in `tests/cross-cutting/authorization-keys.test.ts`, because this module loads at boot, before `@api/error-codes` has been generated. It is typed as a plain `string` to break that cycle.
- `manage` is deliberately absent from the action vocabulary: there are no wildcards.
- The Zod enums built from the generated lists are "circular at runtime" because the lists come from the YAML itself. They narrow the types and can't refuse anything the YAML declares.
- `stepUp` lives on the rule, not the route, so every route reaching that rule inherits the fresh-session requirement.
- A rule is not credential-mintable if it is a platform rule or carries a `stepUp` tier, unless `credential` says otherwise.
- Rule ids must be unique, which is checked when the file is read.
