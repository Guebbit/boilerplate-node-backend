---
source: src/kernel/permissions.ts
source_sha256: 2c80bc133bf1891e08fc863cea306b413aa70d5cf76fa2a064e2c50c427e1370
context_sha256: d47807b5ca77eb846399acc2444032dc7c3b934876d67709d6db55e87cee83d9
generated_at: 2026-12-29T05:25:12.656622+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/permissions.ts

## Purpose
Declares the authorization vocabulary of the kernel: permission rules, permission sets (named bundles of rules), and preset roles (lists of sets). It loads these from two shared YAML artefacts, `shared/authorization-keys.generated.yaml` and `shared/rules/authorization-roles.generated.yaml`, which the PHP twin reads identically. The files are read and validated once at import, so a malformed file fails at boot rather than on a request. The design principle is "roles are data, permissions are code": a deployment can't invent a rule, and `assertDeclared` is where that is enforced.

## Key elements
- `ruleId(action, subject)`: builds the canonical rule id `<action>:<subject>` (for example `readAll:Note`). It is used for role permissions, credential permissions, audit rows and fixtures.
- Re-exported types from `@api/permission-vocabulary`: `ActionOn`, `PermissionAction`, `PermissionRuleId`, `PermissionSetName`, `PermissionSubject`, `StepUpTier`. The vocabulary lists (actions, subjects, set names, scopes, step-up tiers) are generated, and the Zod schemas draw on the same lists.
- `PermissionRule`: one action on one subject, with these fields:
  - `module`, `scope` and `description`.
  - Optional `stepUp` tier: demands a recently proved session.
  - Optional `conditions`: an ABAC filter fragment, where `$caller.<field>` is substituted from the resolved caller.
  - Optional `deniedCode`: a custom `errors[].code` for refusals.
  - Optional `credential`: `false`, or `{ notFor: [...] }`, to restrict which bearer credential kinds may hold the rule.
- `PermissionSet`: a named bundle of rule ids owned by a module.
- `PresetRole`: a role the seeders create. It has `sets`, expanded `permissions`, and an optional `assignable` flag (`false` for roles such as `system`).
- `AUDIENCE_NAMES` / `AudienceName`: `guest`, `unverified` and `customer`. These roles are never stored or granted. `audienceOf` picks one per request from the session and the account's `verifiedAt`.
- `AudienceRole`: an audience role's title, description, sets and expanded permissions.
- `keysDocumentSchema`: the Zod schema for the keys YAML (`version`, `actions`, `implies`, `scopes`, `rules`, `sets`). Its `superRefine` rejects any `implies` entry that names an action absent from `actions:`. It is exported so unit tests can check malformed fixtures.
- `rolesDocumentSchema`: the Zod schema for the roles YAML (`version`, `roles`, and a strict `audience` block built from `AUDIENCE_NAMES`). It is also exported.

The visible portion of the file ends partway through the schema definitions. The loader, `assertDeclared` and `audienceOf` are referenced in comments but their implementations are not shown here.

## Relationships
- Imports `AuthContext`, `AuthorizationScope`, `Caller`, `CallerContext`, `PlatformCaller` and `TenantCaller` types from `@types` (`src/types`).
- Imports `DEPLOYMENT_TENANT_ID` from `@kernel/access/tenant`.
- Imports `BEARER_CREDENTIAL_KINDS` and `BearerCredentialKind` from `@kernel/authentication`. They constrain the `credential.notFor` values.
- Imports the generated vocabulary lists and types from `@api/permission-vocabulary`.
- Other files in the graph, such as `ability.ts`, `middlewares/authorizations.ts`, the contract scripts and the authorization tests, are neighbors of this module. The visible portion of the file doesn't show how they interact with it.

## Notes
- Rule ids must be unique. The file states this is checked when it is read.
- `deniedCode` is a plain `string` and is not validated here. It is checked against the generated error-code catalogue in `tests/cross-cutting/authorization-keys.test.ts`, because `@api/error-codes` may not exist yet when this module loads during `npm run regenerate`.
- A rule with no `credential` field can be held by any credential kind, unless it is a platform rule or has a `stepUp` tier. A credential can never satisfy either of those.
- `manage` is deliberately not a declared rule action, because there is no wildcard.
- Some Zod enums are "circular at runtime". They are built from the YAML's own keys, so they narrow the TypeScript types but can't reject anything the YAML declares.
