---
source: src/kernel/permissions.ts
source_sha256: b748cce487083705a39ea2b4538ad72733fb001f3f5fb00960872a1ecfc427ed
context_sha256: d47807b5ca77eb846399acc2444032dc7c3b934876d67709d6db55e87cee83d9
generated_at: 2026-12-24T04:25:40.297108+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/permissions.ts

## Purpose
Loads and validates the declared permission rules, permission sets and preset roles from two shared YAML artefacts: `shared/authorization-keys.generated.yaml` and `shared/rules/authorization-roles.generated.yaml`. The PHP twin reads the same files. It follows the CanCan/Solidus model: a rule is one action on one subject, a set is a named bundle of rules, and a role is a list of sets. The files are read once at import, so a malformed file fails at boot instead of on the first request. The file's stance is "roles are data, permissions are code": a deployment can't invent a rule, and `assertDeclared` enforces that.

## Key elements
- `ruleId(action, subject)`: builds the rule id `<action>:<subject>` (e.g. `readAll:Note`). Every list of rules uses this spelling.
- Re-exported types from `@api/permission-vocabulary`: `ActionOn`, `PermissionAction`, `PermissionRuleId`, `PermissionSetName`, `PermissionSubject` and `StepUpTier`.
- `PermissionRule`: one declared rule. Fields:
  - `module`, `subject`, `action`, `scope` and `description`.
  - Optional `stepUp` tier (a recently proved session is required).
  - Optional `conditions`: an ABAC filter fragment where `$caller.<field>` is substituted from the resolved caller.
  - Optional `deniedCode`: a custom error code used in place of the generic `FORBIDDEN`.
  - Optional `credential`: `false`, or `{ notFor: [...] }`, to restrict which bearer credential kinds may hold the rule.
- `PermissionSet`: a named bundle of rule ids, owned by a module.
- `PresetRole`: a role the seeders create. It has `sets`, the expanded `permissions`, a `scope`, and an optional `assignable` (false for `system`).
- `AUDIENCE_NAMES` (`guest`, `unverified`, `customer`) and `AudienceName`: the three audience roles. They are never stored or granted. `audienceOf` picks one per request.
- `AudienceRole`: an audience role with `sets` and expanded `permissions`.
- `keysDocumentSchema`: Zod schema for the keys YAML (`version`, `actions`, `implies`, `scopes`, `rules`, `sets`). Its `superRefine` rejects any `implies` entry that names an action missing from `actions:`.
- `rolesDocumentSchema`: Zod schema for the roles YAML. Its `audience` block is strict and built from `AUDIENCE_NAMES`.
- The internal schemas `permissionRuleSchema`, `permissionSetSchema`, `presetRoleSchema`, `audienceRoleSchema` and `stepUpTierSchema`.

The file continues beyond what is shown here. The doc comment names `assertDeclared`, `audienceOf` and a `readShared` helper, and the imports include `readFileSync`, `createHash`, `path`, `parse`, `AuthContext`, `Caller`, `CallerContext`, `PlatformCaller`, `TenantCaller` and `DEPLOYMENT_TENANT_ID`. Their implementations are not visible here.

## Relationships
- Imports `@api/permission-vocabulary`, the generated vocabulary of actions, subjects, set names, scopes and step-up tiers. The Zod enums are built from these lists.
- Imports `BEARER_CREDENTIAL_KINDS` and `BearerCredentialKind` from `src/kernel/authentication.ts` to validate each rule's optional `credential` restriction.
- Imports `DEPLOYMENT_TENANT_ID` from `src/kernel/access/tenant.ts` and the auth/caller types from `src/types`.
- The `deniedCode` comment says `requirePermission` uses its generic `FORBIDDEN` unless a rule names its own code.
- The other graph neighbors are `src/kernel/ability.ts`, `src/kernel/access/query.ts`, `src/kernel/middlewares/authorizations.ts`, `src/kernel/staff-read.ts`, `src/kernel/config.ts`, the `scripts/contracts` and `scripts/docs` generators, and the contract and cross-cutting tests. The visible part of the file doesn't show how they interact with it.

## Notes
- There is no wildcard action. `manage` is deliberately absent from the declared action vocabulary.
- A rule with no `credential` field may be held by every credential kind, unless it is a platform rule or carries a `stepUp` tier. A credential can never satisfy either of those.
- `deniedCode` is a plain `string` here. The generated `@api/error-codes` may not exist yet when this module loads during `npm run regenerate`'s `contracts:bundle` step, so validating it here would create an ordering cycle. A test elsewhere checks it against the error-code catalogue.
- Several Zod enums are "circular at runtime". They are built from lists generated from the YAML itself, so they narrow the types but can't reject anything the YAML declares.
- `keysDocumentSchema` and `rolesDocumentSchema` are exported so unit tests can check malformed fixtures directly.
