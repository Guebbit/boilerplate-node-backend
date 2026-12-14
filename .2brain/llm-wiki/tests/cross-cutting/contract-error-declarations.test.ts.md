---
source: tests/cross-cutting/contract-error-declarations.test.ts
source_sha256: 02b95d3bab849cdb2baf36db47a9af9e07135ae4a112e63bb2a067ff4bf24185
context_sha256: eb3b5260d6230b6415df75a60540faeff0f49c879842aa4b7999793573eccf03
generated_at: 2026-12-14T08:28:01.892425+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/contract-error-declarations.test.ts

## Purpose
A cross-cutting Jest test that checks the API contract (the per-module `openapi.yaml` fragments) declares every error status the id rule and the guards can answer. The contract is shared with a paired frontend and a PHP twin, so an undeclared status is a response their generated types lack. It reads the fragments rather than the generated bundle, so a failure points at a line someone actually edits.

## Key elements
- `operations()` / `takingAnId()` — parse each module's `openapi.yaml` under `MODULES_ROOT` into `{module, route, method, codes}`, then keep operations whose path matches `TAKES_AN_ID` (`/\{[^}]*[Ii]d\}/`, matched on the parameter name).
- `describe('declared error responses')` — a canary test that the sweep isn't running over an empty list, plus a check that every operation with an id in its path declares `404`. A malformed id answers the same 404 as an unknown one (`requireId`).
- `sendsEnrollment(action, subject)` — works out whether the guard would answer `SECOND_FACTOR_ENROLLMENT_REQUIRED`. It builds stub `AuthContext`s for each preset role, with and without `verified`, and compares `holds` for an unenrolled versus an enrolled caller. It uses the kernel helpers so `IMPLIED_BY` is honoured as in the guard.
- `obligationsOf(route)` — returns the `{status, code}` pairs a mounted route's guards require its operation to list:
  - `REAUTH_REQUIRED` (401) from `requireFreshAuth` guards or a rule with `stepUp`;
  - the rule's `deniedCode` (403);
  - the enrollment code (403).
- `specKey(route)` — turns a mounted Express path such as `GET /products/:id` into the spec form `GET /products/{id}`.
- `describe('declared error codes')` — the checks on `x-error-codes`, via `errorCodeIndex()`:
  - every non-`scope: app` catalogue code is listed on at least one operation;
  - every guard-made code is listed on every operation whose route mounts the guard, and any route matching no operation fails;
  - the permission names in each operation's `bearerAuth` / `apiKeyAuth` security scopes match what its route guards ask. The visible content ends partway through this last test.
- `IDEMPOTENCY_CODES`, `SIGN_IN_GUARD_CODES` — catalogue codes exempted from the orphan check. The idempotency codes are exempt only when no operation takes an `Idempotency-Key` header. The sign-in guard codes are always exempt, because the root catalogue keeps them in deployments with no sign-in module.

## Relationships
- `tests/support/paths.ts` (`MODULES_ROOT`), `tests/support/spec-walk.ts` (`errorCodeIndex`, `listOperations`, `readSpec`), `tests/support/contract-routes.ts` (`everyMountedRoute`, `MountedRoute`) and `tests/support/stub.ts` (`asStub`) are the test support layer.
- `src/kernel/permissions.ts` (`PRESET_ROLES`, `callerForSubject`, `findRule`, `ruleId`, `staffRoleWithheld`) and `src/kernel/ability.ts` (`holds`) supply the rules, so the test derives obligations from the real permission rules rather than a second list.
- `src/types/auth-context.ts` / `src/types/index.ts` supply `AuthContext` for the stub callers.

## Notes
- `GET /account`, `GET /observability/events` and `GET /observability/metrics` are deliberately not asserted. Whether each is an omission or an intended shape is for those endpoints to decide, in a file shared by three repos.
- The failing-on-unmatched-routes behaviour exists so the sweep can't shrink silently.
- The check on guard-made codes uses `specKey`, so it relies on mounted path parameters being `:name` style.
- The file mocks the authorizations middleware with `authGuardsMock()` so mounted routes expose their permission asks.
- The header comment mentions a response-contract test helper that fails any HTTP test whose answer carries a code its operation doesn't list, and a separate test covering the 422 on body and query ids; neither is part of this file.
