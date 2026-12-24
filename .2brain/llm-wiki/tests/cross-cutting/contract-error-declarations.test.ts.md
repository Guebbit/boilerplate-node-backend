---
source: tests/cross-cutting/contract-error-declarations.test.ts
source_sha256: 63656e8842cc1033da2a6748f8a6eac542c6b0c4ea031ebf5d1945499f4a4e7f
context_sha256: eb3b5260d6230b6415df75a60540faeff0f49c879842aa4b7999793573eccf03
generated_at: 2026-12-24T04:31:34.403220+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/contract-error-declarations.test.ts

## Purpose
A Jest sweep that checks the OpenAPI contract declares every error status and code the API can actually answer. It reads the per-module contract fragments (`openapi.yaml` under each module), not the generated bundle, so a failure points at a file someone edits. The contract is shared with the paired frontend and a PHP twin, so an undeclared status leaves their generated types without a response the API can send.

## Key elements
- `operations()` / `takingAnId()`: parse every module's `openapi.yaml` into `{module, route, method, codes}` and keep those whose path matches `TAKES_AN_ID` (`{...Id}` parameters).
- `declared error responses` suite:
  - A canary test fails if no operations are found, so a renamed fragment can't make the sweep pass vacuously.
  - A test requires `404` on every operation with an id in its path, because a malformed id answers the same 404 as an unknown one (`requireId`).
- `sendsEnrollment(action, subject)`: decides whether a guard would send `SECOND_FACTOR_ENROLLMENT_REQUIRED`. It builds stub `AuthContext`s for each `PRESET_ROLES` role, verified or not. The code is owed when the role is withheld (`staffRoleWithheld`), would hold the rule once enrolled, and does not hold it as it stands.
- `obligationsOf(route)`: returns the `{status, code}` pairs a mounted route's guards require. It covers `REAUTH_REQUIRED` from a `requireFreshAuth` guard or a `stepUp` rule, the rule's `deniedCode` as 403, and the enrolment code.
- `specKey(route)`: converts a mounted `:param` path to the spec's `{param}` form.
- `declared error codes` suite:
  - Every catalogue code that is not app-scoped appears on at least one operation. Exceptions are `SIGN_IN_GUARD_CODES` and `IDEMPOTENCY_CODES`. The idempotency codes are only required if some operation takes an `Idempotency-Key` header.
  - Every guard-made code is listed on every route that mounts the guard. A route with no matching operation fails as `unmatched`, so the sweep can't shrink silently.
  - Permission names in an operation's security scopes (`bearerAuth`, `apiKeyAuth`, `personalTokenAuth`) match what its route guards ask. The prompt cuts off partway through this test.
- A `jest.mock` of `@kernel/middlewares/authorizations` uses `authGuardsMock()` from `@tests/routes`.

## Relationships
- `tests/support/paths.ts` provides `MODULES_ROOT`, used to find the fragments.
- `tests/support/contract-routes.ts` provides `everyMountedRoute()` and `MountedRoute`, which carry each route's method, path, guards and permission asks.
- `tests/support/spec-walk.ts` provides `errorCodeIndex`, `listOperations` and `readSpec`.
- `src/kernel/permissions.ts` provides `PRESET_ROLES`, `callerForSubject`, `findRule`, `ruleId` and `staffRoleWithheld`. `src/kernel/ability.ts` provides `holds`. Together they derive the obligations from the kernel's own rules, not a second list.
- `tests/support/stub.ts` provides `asStub`, and `src/types/auth-context.ts` (via `@types`) provides `AuthContext`, for the stub contexts.
- The header notes that another test-support check fails any HTTP test whose response carries a code its operation doesn't list. That is the runtime counterpart to this static sweep.
- The header notes that the 422 for body and query ids is covered in a separate integration test, which this file leaves out.

## Notes
- `GET /account`, `GET /observability/events` and `GET /observability/metrics` are deliberately not asserted for the id-404 rule. Whether each is an omission or intentional is left to those endpoints, since the contract file is shared across three repos.
- The sign-in guard codes are exempt from the orphan check because the root contract's catalogue keeps them even in a deployment with no sign-in module. The same applies to the idempotency codes when no operation takes the header.
- The `never` casts in `obligationsOf` and `sendsEnrollment` work around the guard's own typing of `requirePermission` asks.
