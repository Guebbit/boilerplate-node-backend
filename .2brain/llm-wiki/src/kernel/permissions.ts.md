---
source: src/kernel/permissions.ts
source_sha256: b748cce487083705a39ea2b4538ad72733fb001f3f5fb00960872a1ecfc427ed
context_sha256: fc43ca0723db9d19bcae4b6933db1074e77a5fd66e9f2570728c2a92c729aece
generated_at: 2026-12-24T23:49:28.933080+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/permissions.ts

## Purpose
Loads and validates the declared permission rules, permission sets and preset roles from two shared YAML artefacts: `shared/authorization-keys.generated.yaml` and `shared/rules/authorization-roles.generated.yaml`. The PHP twin reads these same files. The model has three layers: a rule (`<action>:<subject>`), a set (a named bundle of rules) and a role (a list of sets). Roles are data and permissions are code, so a deployment can't invent a rule. The files are read once at import, so a malformed file throws at boot and not on a request.

## Key elements
- `ruleId(action, subject)`: builds the rule id string, such as `readAll:Note`. Every list of rules uses this spelling.
- `PermissionRule`: a declared rule with these fields:
  - `module`, `subject`, `action`, `scope` and `description`.
  - Optional `stepUp` tier, which requires a recently proved session.
  - Optional `conditions`, an ABAC filter fragment where `$caller.<field>` is substituted from the resolved caller.
  - Optional `deniedCode`, a custom refusal error code that replaces the generic `FORBIDDEN`.
  - Optional `credential`, which is `false` or `{ notFor: [...] }` and limits which bearer credential kinds may hold the rule.
- `PermissionSet`: a named bundle of rule ids, declared by the owning module.
- `PresetRole`: a role the seeders create, with `sets` and the `permissions` those sets expand to. It has an optional `assignable` flag, which is `false` for roles like `system`.
- `AUDIENCE_NAMES` / `AudienceName`: the three audience roles `guest`, `unverified` and `customer`. They are never stored or granted. The comments say `audienceOf` picks one per request.
- `AudienceRole`: an audience role with title, description, sets and expanded permissions.
- `keysDocumentSchema`: the Zod schema for the keys YAML (`version`, `actions`, `implies`, `scopes`, `rules`, `sets`). It is exported so tests can check malformed fixtures. A `superRefine` rejects any `implies` entry that names an action missing from `actions:`.
- `rolesDocumentSchema`: the Zod schema for the roles YAML. Its `audience` block is strict and built from `AUDIENCE_NAMES`.
- Re-exported types from `@api/permission-vocabulary`: `ActionOn`, `PermissionAction`, `PermissionRuleId`, `PermissionSetName`, `PermissionSubject` and `StepUpTier`.
- `assertDeclared`: named in the module doc as the place where "no invented rules" is enforced. Its implementation is not visible in the part of the file I was given.

## Relationships
- Imports `DEPLOYMENT_TENANT_ID` from `src/kernel/access/tenant.ts`.
- Imports `BEARER_CREDENTIAL_KINDS` and the `BearerCredentialKind` type from `src/kernel/authentication.ts`. They are used in the schema for a rule's `credential` field.
- Imports its action, scope, set-name, subject and step-up vocabularies from `@api/permission-vocabulary`. That vocabulary is generated from the same YAML.
- Imports `AuthContext`, `AuthorizationScope`, `Caller` and related types from `@types`.
- The other neighbors (`src/kernel/ability.ts`, `src/kernel/access/query.ts`, `src/kernel/middlewares/authorizations.ts`, `src/kernel/staff-read.ts`, `src/kernel/config.ts`, the access module's `grants.ts` and `memberships.ts`, the generator scripts under `scripts/`, and the access tests) are in its dependency graph. The visible code doesn't show how each one uses this file.

## Notes
- `deniedCode` is not checked against the error-code catalogue here. `tests/cross-cutting/authorization-keys.test.ts` checks it. This module loads at boot, before `@api/error-codes` has been generated, so it keeps `deniedCode` as a plain `string`.
- `manage` is deliberately absent from the action vocabulary. There are no wildcards.
- The `z.enum` calls over the generated lists are circular at runtime. They narrow the types and can't reject anything the YAML declares.
- Rules that are platform-scoped or carry a `stepUp` tier can never be held by a credential, even when `credential` is absent.
