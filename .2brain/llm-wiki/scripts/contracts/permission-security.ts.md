---
source: scripts/contracts/permission-security.ts
source_sha256: 727ca49e57542d61d241d08780fcab504312d0b65b0c5b9ea146a9d9ef7deb5c
context_sha256: b9a882ca0359f3d7cff3f344a00e88634b6e661c8b44c75518677e3c62b765a9
generated_at: 2026-12-24T23:31:24.886064+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/permission-security.ts

## Purpose
A bundler step that reads the permission names an operation declares in its OpenAPI `security` requirements (the scopes list, e.g. `bearerAuth: ['readAll:Payment']`). It writes the error codes those permissions imply into the operation's `x-error-codes`, so fragments never list them by hand. Rules come from the kernel, so the contract answers the same question the runtime guard does.

## Key elements
- `permissionNamesOf(operation)` (exported): collects permission names from the `bearerAuth`, `apiKeyAuth` and `personalTokenAuth` scopes. Names are de-duplicated in first-seen order. It returns `[]` if the operation asks for none.
- `withPermissionErrorCodes` (exported `Step`): for each operation, merges the codes of every named permission into `x-error-codes`. Codes are de-duplicated and sorted within each status. It sets `x-error-codes` only if the merged result is non-empty.
- `codesOfPermission(name, where)` (internal): looks up the rule with `findRule` and returns the codes by status:
  - `403`: the rule's `deniedCode` or `FORBIDDEN`, plus `SECOND_FACTOR_ENROLLMENT_REQUIRED` when applicable.
  - `401`: `REAUTH_REQUIRED` if the rule has `stepUp`.
  - It throws if no rule declares the name.
- `sendsEnrollment(name)` (internal): true if some preset role, with `verified` either true or false, is withheld (`staffRoleWithheld`) and would hold the rule once `authenticatorArmed` is true but doesn't hold it now. It builds a placeholder `AuthContext` for this check.

## Relationships
- `./openapi-document`: supplies the `Operation` and `Step` types and `operationsOf`, which iterates route/method/operation.
- `@kernel/permissions`: supplies `PRESET_ROLES`, `findRule`, `staffRoleWithheld`, `callerForSubject` and the `PermissionSubject` type.
- `@kernel/ability`: supplies `holds`, which evaluates whether a caller has an action on a subject.
- `@types` (`AuthContext`): the shape of the synthetic context used in the enrollment check.
- `openapi-bundle.ts` is a neighbor, but this file doesn't import it. The step is presumably run from the bundler pipeline, though that isn't visible here.

## Notes
- The step runs before the unknown-code check, so the codes it writes are validated too.
- An unknown permission name fails the bundle with `[openapi] <METHOD> <route>: security names "<name>", which no rule declares.`
- The enrollment check goes through the kernel's helpers so that `IMPLIED_BY` is honoured as the guard honours it. It mirrors `wouldHoldOnceEnrolled`.
- `holds` is widened to `PermissionSubject` because the generic can't correlate the rule's action and subject at runtime.
- The module's `@see` points to `#the-permission-on-an-operation` in a contract-fragmentation doc. For related background, see `scripts/contracts/fragments.ts`.
