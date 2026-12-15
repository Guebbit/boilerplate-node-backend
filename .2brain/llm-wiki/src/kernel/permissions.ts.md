---
source: src/kernel/permissions.ts
source_sha256: 9b7da6373344ef3241a88d9ea74acd1849c9571baac416e1efb6623288dbc120
context_sha256: c47ca270d9c5ffcad9b36bfb8cf45cf4c13df3357569b96703abb524aaf9ce1a
generated_at: 2026-12-14T11:04:44.661555+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/permissions.ts

## Purpose
Loads the declared permission rules, permission sets and preset roles from two shared YAML artefacts (`shared/authorization-keys.generated.yaml` and `shared/rules/authorization-roles.generated.yaml`) that the PHP twin reads identically. It uses a CanCan/Solidus-style model of three layers: a rule is one action on one subject, a set is a named bundle of rules, and a role is a list of sets. Roles are data and permissions are code: a deployment can't invent a rule. The files are parsed once at import, so a malformed file fails at boot instead of on a request.

## Key elements
- `ruleId(action, subject)`: returns the rule id string `<action>:<subject>`, e.g. `display:Note`. All lists of rules use this spelling.
- `PermissionRule`: a declared rule with these fields:
  - `module`, `subject`, `action`, `scope` and `description`.
  - Optional `stepUp` tier (a recently proved session is required).
  - Optional `conditions`, an ABAC filter fragment where `$caller.<field>` is substituted from the resolved caller.
  - Optional `deniedCode`, a custom error code for refusals.
  - Optional `credential`, where `false` means the rule can't be minted into an API key.
- `PermissionSet`: a named bundle (`name`, `module`, `description`, `rules` as rule ids).
- `PresetRole`: a role the seeders create (`name`, `scope`, `title`, `description`, `sets`, expanded `permissions`, optional `assignable`). `assignable: false` marks roles such as `system`.
- `AUDIENCE_NAMES` / `AudienceName`: the three audience roles `guest`, `unverified` and `customer`. They are never stored or granted. `audienceOf` picks one per request.
- `AudienceRole`: an audience role's `title`, `description`, `sets` and expanded `permissions`.
- `keysDocumentSchema`: the Zod schema for the keys YAML. It has a `superRefine` check that every action named in `implies` is declared in `actions:`.
- `rolesDocumentSchema`: the Zod schema for the roles YAML. Its `audience` block is a strict object built from `AUDIENCE_NAMES`.
- Re-exported types from `@api/permission-vocabulary`: `ActionOn`, `PermissionAction`, `PermissionRuleId`, `PermissionSetName`, `PermissionSubject` and `StepUpTier`.
- `SHARED`: a private constant for the repo-root `shared/` directory. A helper in the unseen part of the file parses a shared file against a schema and reports errors via `z.prettifyError`.
- `assertDeclared` is named in the header as the place where "a deployment may never invent a rule" is enforced. Its body isn't visible here.

## Relationships
- Imports `DEPLOYMENT_TENANT_ID` from `@kernel/access/tenant`.
- Imports the generated vocabulary lists and types from `@api/permission-vocabulary`: actions, subjects, set names, scopes and step-up tiers.
- Imports the types `AuthContext`, `AuthorizationScope`, `Caller`, `CallerContext`, `PlatformCaller` and `TenantCaller` from `@types`.
- Beyond these imports, how the other neighbors consume this module isn't visible in the shown portion. They are the ability, authorization middleware, access services, role and contract/doc generator files.

## Notes
- `manage` is deliberately not a declared action. There is no wildcard.
- A rule with a `stepUp` tier, and any platform rule, can never be minted onto a credential.
- Several Zod enums are "circular at runtime". They are built from the generated vocabulary, which comes from the YAML itself, and only narrow the TypeScript types.
- `deniedCode` is a plain `string` here. It is checked against the generated error-code catalogue in `tests/cross-cutting/authorization-keys.test.ts`, not at load time. `@api/error-codes` doesn't exist yet when this module loads during `npm run regenerate`'s `contracts:bundle` step.
- The schemas are exported so unit tests can check malformed fixtures without going through the filesystem path resolved at import.
