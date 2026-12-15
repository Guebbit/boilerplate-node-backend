---
source: scripts/contracts/permission-security.ts
source_sha256: c1b28f9119365490623b5069dc2d6c56132fad96007793893d948208fdd59c1a
context_sha256: b9a882ca0359f3d7cff3f344a00e88634b6e661c8b44c75518677e3c62b765a9
generated_at: 2026-12-14T10:03:12.363721+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/permission-security.ts

## Purpose

A bundler step that reads the permission names an OpenAPI operation declares in its `security` scopes (for `bearerAuth` / `apiKeyAuth`) and writes the error codes those permissions imply into the operation's `x-error-codes`. Fragments therefore never list these codes by hand. Rules are read from the kernel, not copied, so the contract asks the same question the runtime guard does.

## Key elements

- `permissionNamesOf(operation)`: returns the unique permission names (e.g. `display:Payment`) from an operation's security requirements, in first-seen order. Returns an empty array if there are none.
- `withPermissionErrorCodes` (a `Step`): iterates every operation via `operationsOf`, merges the codes from each named permission into `x-error-codes`, and dedupes and sorts them within each status. It only sets `x-error-codes` if the merged result is non-empty.
- `codesOfPermission(name, where)` (internal): looks up the rule with `findRule` and returns the codes it implies:
  - 403: the rule's `deniedCode`, or `FORBIDDEN` by default.
  - 403: `SECOND_FACTOR_ENROLLMENT_REQUIRED`, when `sendsEnrollment` is true.
  - 401: `REAUTH_REQUIRED`, when the rule has a `stepUp` tier.
  - Throws if no rule declares the name.
- `sendsEnrollment(name)` (internal): true when, for some preset role and some `verified` value, a staff role is currently withheld (`staffRoleWithheld`), the rule would hold once `authenticatorArmed` is true, and it does not hold now. It builds a synthetic `AuthContext` for each combination and checks with `holds` and `callerForSubject`.
- Constants: `PERMISSION_SCHEMES`, `ENROLLMENT`, `FORBIDDEN`, `REAUTH`.

## Relationships

- `./openapi-document`: supplies the `Operation` and `Step` types and `operationsOf`, which enumerates the operations.
- `@kernel/permissions`: supplies `PRESET_ROLES`, `findRule`, `staffRoleWithheld`, `callerForSubject` and the `PermissionSubject` type.
- `@kernel/ability`: supplies `holds`, the permission check.
- `@types` (`AuthContext`): the shape of the synthetic caller context used in `sendsEnrollment`.
- `openapi-bundle.ts` is a graph neighbor, and this step is the kind of bundler step it runs. This file does not import it, and the visible source does not show how it is wired in.

## Notes

- A comment says the step runs before the unknown-code check, so the codes it writes are validated too.
- In `sendsEnrollment`, only `id`, `roles` and the armed flag affect the result. The other `AuthContext` fields are neutral filler.
- `holds` is called with `<PermissionSubject>` because TypeScript cannot correlate the rule's action and subject at runtime.
- The permission name format is `<action>:<Subject>`. An unknown name fails the bundle with an `[openapi] <METHOD> <route>: ...` error.
- Design background is in `scripts/contracts/fragments.ts`.
