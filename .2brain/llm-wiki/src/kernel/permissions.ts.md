---
source: src/kernel/permissions.ts
source_sha256: 2c80bc133bf1891e08fc863cea306b413aa70d5cf76fa2a064e2c50c427e1370
context_sha256: fc43ca0723db9d19bcae4b6933db1074e77a5fd66e9f2570728c2a92c729aece
generated_at: 2026-12-29T06:14:25.940316+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/permissions.ts

## Purpose
Declares the authorization vocabulary at runtime: permission **rules** (one action on one subject, id `<action>:<subject>`), named **sets** (bundles of rules), and preset **roles** (lists of sets). It reads two shared YAML artefacts, `shared/authorization-keys.generated.yaml` and `shared/rules/authorization-roles.generated.yaml`. The PHP twin reads the same files. The principle is "roles are data, permissions are code": a deployment may not invent a rule, because a rule nothing checks grants nothing.

## Key elements
- `ruleId(action, subject)`: builds the `action:subject` id string. Every list of rules uses this spelling (role permissions, credential permissions, audit rows, fixtures).
- Type re-exports from `@api/permission-vocabulary`: `ActionOn`, `PermissionAction`, `PermissionRuleId`, `PermissionSetName`, `PermissionSubject`, `StepUpTier`.
- `PermissionRule` (interface): `module`, `subject`, `action`, `scope`, `description`, plus optional fields:
  - `stepUp`: demands a recently proved session. It sits on the rule, not the route.
  - `conditions`: an ABAC filter fragment, with `$caller.<field>` substituted from the resolved caller.
  - `deniedCode`: a rule-specific `errors[].code` used instead of the generic `FORBIDDEN`.
  - `credential`: `false`, or `{ notFor: BearerCredentialKind[] }`, limiting which credentials may hold the rule.
- `PermissionSet` (interface): `name`, `module`, `description`, `rules` (rule ids).
- `PresetRole` (interface): `name`, `scope`, `title`, `description`, `sets`, expanded `permissions`, and optional `assignable`. `assignable: false` marks roles like `system` that no request may hand to an account.
- `AUDIENCE_NAMES` (`guest`, `unverified`, `customer`) and `AudienceName`: the three audience roles. They are never stored or granted. `audienceOf` picks one per request, from the session and the account's `verifiedAt`.
- `AudienceRole` (interface): `title`, `description`, `sets`, expanded `permissions`.
- `keysDocumentSchema`: a Zod schema for the keys YAML (`version`, `actions`, `implies`, `scopes`, `rules`, `sets`). A `superRefine` rejects `implies` entries that name actions missing from `actions:`.
- `rolesDocumentSchema`: a Zod schema for the roles YAML (`version`, `roles`, and a strict `audience` block built from `AUDIENCE_NAMES`).
- The module docs also name `assertDeclared`, which enforces that rules are declared. The visible excerpt does not show its definition.

## Relationships
- Imports `DEPLOYMENT_TENANT_ID` from `@kernel/access/tenant`.
- Imports `BEARER_CREDENTIAL_KINDS` and `BearerCredentialKind` from `@kernel/authentication`, to validate `credential.notFor`.
- Imports the generated vocabulary lists (`PERMISSION_ACTIONS`, `PERMISSION_SET_NAMES`, `PERMISSION_SUBJECTS`, `AUTHORIZATION_SCOPES`, `STEP_UP_TIERS`) and types from `@api/permission-vocabulary`.
- Imports the `AuthContext`, `AuthorizationScope`, `Caller`, `CallerContext`, `PlatformCaller` and `TenantCaller` types from `@types`.
- Beyond the imports, the neighbor list also includes `src/kernel/ability.ts`, `src/kernel/middlewares/authorizations.ts`, `src/kernel/staff-read.ts`, the access services (`grants.ts`, `memberships.ts`), the contract and doc scripts, and the access tests. They are graph neighbors, but the visible excerpt doesn't show how they interact with this file.

## Notes
- Both YAML files are read and validated once at import, not per request. A malformed file throws at boot, which keeps YAML parsing off the authorization hot path.
- There is no `manage` wildcard action, and rule ids are unique. Per the docs, this is checked when the file is read.
- `deniedCode` is a plain `string` here on purpose. It is checked against the generated error-code catalogue in `tests/cross-cutting/authorization-keys.test.ts`, because `@api/error-codes` may not exist yet when this module loads during `npm run regenerate`.
- Several Zod enums are built from the generated lists and are "circular at runtime". They only narrow the types and can't refuse anything the YAML declares.
- A rule with no `credential` field can be held by any credential kind, unless it is a platform rule or carries a `stepUp` tier. A credential can never satisfy either of those.
