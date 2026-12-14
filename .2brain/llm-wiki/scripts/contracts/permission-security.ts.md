---
source: scripts/contracts/permission-security.ts
source_sha256: c1b28f9119365490623b5069dc2d6c56132fad96007793893d948208fdd59c1a
context_sha256: b9a882ca0359f3d7cff3f344a00e88634b6e661c8b44c75518677e3c62b765a9
generated_at: 2026-12-14T07:13:35.947586+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/permission-security.ts

## Purpose
A bundler step that reads the permission names an operation declares in its OpenAPI `security` requirements (the scopes list of `bearerAuth` / `apiKeyAuth`, e.g. `'display:Payment'`) and writes the error codes those permissions imply into the operation's `x-error-codes`. Fragments therefore never list these codes by hand. Rules are read through the kernel, not copied, so the contract matches the guard's own behaviour.

## Key elements
- `permissionNamesOf(operation)`: returns the unique permission names from an operation's security requirements, in first-seen order. It checks only the `bearerAuth` and `apiKeyAuth` schemes and returns `[]` if there are none.
- `withPermissionErrorCodes` (a `Step`): for every operation, merges the codes from each named permission into `x-error-codes`. Codes are deduplicated and sorted within each status, and the field is only set if the merged result is non-empty.
- `codesOfPermission` (internal): builds the per-status codes for one permission.
  - 403: the rule's `deniedCode`, or `FORBIDDEN` by default.
  - 403: also `SECOND_FACTOR_ENROLLMENT_REQUIRED` when `sendsEnrollment` is true.
  - 401: `REAUTH_REQUIRED` when the rule has a `stepUp` tier.
- `sendsEnrollment` (internal): checks whether any preset role, with `verified` true or false, is withheld as a staff role (`staffRoleWithheld`) and would hold the rule once `authenticatorArmed` is true but does not hold it now. It builds a synthetic `AuthContext` and tests with `holds`. It mirrors `wouldHoldOnceEnrolled`.

## Relationships
- `./openapi-document`: provides the `Operation` and `Step` types and `operationsOf`, which iterates the document's operations.
- `@kernel/permissions`: provides `findRule`, `PRESET_ROLES`, `callerForSubject`, `staffRoleWithheld` and the `PermissionSubject` type.
- `@kernel/ability`: provides `holds`, the check used to compare the enrolled and unenrolled contexts.
- `@types`: provides the `AuthContext` type, used for the synthetic context.
- `./openapi-bundle`: a graph neighbour. This file does not import it. The doc comment says "the bundler" runs this step, so the bundle presumably chains it with the other steps.

## Notes
- An operation that names a permission no rule declares makes the step throw, with `[openapi] <METHOD> <route>: security names "<name>", which no rule declares.`
- The step is documented as running before the unknown-code check, so the codes it writes are validated too.
- The synthetic `AuthContext` only varies `id`, `roles`, `verified` and the armed flag. The other fields are neutral filler.
- `holds` is called with the whole `PermissionSubject` union because the generic cannot correlate the rule's action and subject at the type level.
- Background is in `scripts/contracts/fragments.ts`.
