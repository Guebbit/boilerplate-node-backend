---
source: tests/cross-cutting/contract-error-declarations.test.ts
source_sha256: 47c4b8cee8b4e7931fd266116e2c8916b411573b4be5f027fd3115a304d2586c
context_sha256: eb3b5260d6230b6415df75a60540faeff0f49c879842aa4b7999793573eccf03
generated_at: 2026-12-25T00:44:10.471942+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/contract-error-declarations.test.ts

## Purpose
A cross-cutting Jest test that checks the API contract declares every error status the code can actually answer. The contract is shared byte for byte with the paired frontend and the PHP twin, so an undeclared status is a response their generated types lack. It reads the per-module `openapi.yaml` fragments, not the generated bundle, so a failure points at a line someone edits.

## Key elements
- `operations()` reads every module's `openapi.yaml` under `MODULES_ROOT`. It returns each operation's module, route, method and declared response codes.
- `takingAnId()` keeps operations whose path matches `TAKES_AN_ID` (`/\{[^}]*[Ii]d\}/`). Matching is on the parameter name, not a route list.
- `describe('declared error responses')` has two tests:
  - A canary that fails if fewer than 40 operations, or fewer than 20 id-taking operations, are found. This stops the sweeps from passing on an empty list.
  - A check that every operation with an id in its path declares `404`. A malformed id answers the same 404 as an unknown id (`requireId`).
- `sendsEnrollment(action, subject)` returns true when some preset role would hold the rule once enrolled but doesn't hold it now. This is the case where the guard sends `SECOND_FACTOR_ENROLLMENT_REQUIRED`. It builds stub `AuthContext`s and uses the kernel helpers `staffRoleWithheld`, `callerForSubject` and `holds`.
- `obligationsOf(route)` returns the `{status, code}` pairs a mounted route's guards oblige its operation to list:
  - `401 REAUTH_REQUIRED` for a `requireFreshAuth` guard or a `stepUp` rule.
  - `403 <rule.deniedCode>` for a rule with a `deniedCode`.
  - `403` enrollment-required where `sendsEnrollment` is true.
- `specKey(route)` converts a mounted `:param` path to the spec's `{param}` form, giving `METHOD /path`.
- `describe('declared error codes')` has three tests:
  - Every catalogue code that isn't app-scoped is listed on at least one operation. The idempotency codes are exempt when no operation takes an `Idempotency-Key` header.
  - Every guard-made code is listed on every route that mounts the guard. It also fails on any mounted route that matches no spec operation, so the sweep can't shrink silently.
  - The permission names in each operation's security scopes (`bearerAuth`, `apiKeyAuth`, `personalTokenAuth`) match what its route guards ask, in both directions. A name no mounted guard asks for counts as stale. (The file shown ends partway through this test.)

## Relationships
- `@tests/paths` supplies `MODULES_ROOT`.
- `@tests/contract-routes` supplies `everyMountedRoute` and `MountedRoute`, the route table the guard obligations are read from.
- `@tests/spec-walk` supplies `errorCodeIndex`, `listOperations` and `readSpec`, which give access to the spec and its `x-error-codes`.
- `@kernel/permissions` supplies `PRESET_ROLES`, `callerForSubject`, `findRule`, `ruleId` and `staffRoleWithheld`.
- `@kernel/ability` supplies `holds`.
- Reading the guards from these kernel modules means no second list of codes is kept in the test.
- `@tests/stub` supplies `asStub`, and `@types` supplies `AuthContext`, used to build fake caller contexts.
- It mocks `@kernel/middlewares/authorizations` with `authGuardsMock()` from `@tests/routes`.

## Notes
- Out of scope: the 422 on a body or query id (`tests/integration/malformed-ids.test.ts`). `GET /account`, `GET /observability/events` and `GET /observability/metrics` are deliberately not asserted.
- Service-made codes that only a test can see are enforced elsewhere, by `tests/support/response-contract.ts`, which fails HTTP tests whose answer carries a code the operation doesn't list.
- `sendsEnrollment` mirrors the guard's own `wouldHoldOnceEnrolled` check, which keeps `IMPLIED_BY` honoured. It uses `as never` casts because the ask comes from a `requirePermission` mount the guard has already typed.
- Docs: `docs/understand/request-flow.md` and `docs/reference/errors.md`.
