---
source: scripts/contracts/permission-security.ts
source_sha256: 727ca49e57542d61d241d08780fcab504312d0b65b0c5b9ea146a9d9ef7deb5c
context_sha256: b9a882ca0359f3d7cff3f344a00e88634b6e661c8b44c75518677e3c62b765a9
generated_at: 2026-12-24T04:17:01.321990+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/permission-security.ts

## Purpose
Reads the permission names an OpenAPI operation declares in its `security` scopes lists (for `bearerAuth`, `apiKeyAuth` and `personalTokenAuth`). It then writes the error codes those permissions imply into the operation's `x-error-codes`. Fragments therefore never list these codes by hand. Rules are looked up through the kernel, never a copy, so the bundler asks the same question the runtime guard does.

## Key elements
- `permissionNamesOf(operation)` returns the permission names (e.g. `readAll:Payment`) across all three schemes. They come back deduplicated in first-seen order, and the result is empty if the operation asks for none.
- `withPermissionErrorCodes` is the exported bundler `Step`. For each operation in the document it merges the codes from every named permission into `x-error-codes`. Codes are deduplicated and sorted within each status. It sets `x-error-codes` only if the merged result is non-empty.
- `codesOfPermission(name, where)` (internal) returns the codes for one permission:
  - 403: the rule's `deniedCode`, or `FORBIDDEN` if none is set.
  - 403: `SECOND_FACTOR_ENROLLMENT_REQUIRED`, if `sendsEnrollment(name)` is true.
  - 401: `REAUTH_REQUIRED`, if the rule has a `stepUp` tier.
  - It throws if no rule declares the name.
- `sendsEnrollment(name)` (internal) decides whether the enrollment 403 applies. It checks every preset role against both `verified` states using a neutral synthetic `AuthContext`. It returns true when staff are withheld (`staffRoleWithheld`), the rule holds once `authenticatorArmed` is true, and it does not hold now.

## Relationships
- `./openapi-document`: imports the `Operation` and `Step` types and the `operationsOf` iterator, which yields `{ route, method, operation }`.
- `./openapi-bundle` (neighbor): not imported here. It is presumably where this step runs. The doc comment says the step runs before the unknown-code check.
- `@kernel/permissions`: supplies `PRESET_ROLES`, `findRule`, `staffRoleWithheld`, `callerForSubject` and the `PermissionSubject` type.
- `@kernel/ability`: supplies `holds`, used with the `PermissionSubject` type to evaluate rules. The comment says this honours `IMPLIED_BY` the way the guard does.
- `@types`: supplies the `AuthContext` type used to build the synthetic caller.

## Notes
- An unknown permission name throws at bundle time. The message is `[openapi] <METHOD> <route>: security names "<name>", which no rule declares.`
- `sendsEnrollment` mirrors the kernel's `wouldHoldOnceEnrolled` pair, but it is built from the exported helpers rather than calling that function.
- `holds<PermissionSubject>` is deliberately widened to the whole subject union. TypeScript cannot correlate the rule's runtime action and subject values.
- Existing `x-error-codes` entries are kept and merged with the generated ones.
- The codes written here are checked by the later unknown-code step.
