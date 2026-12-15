---
source: tests/cross-cutting/contract-error-declarations.test.ts
source_sha256: c01d3b72da192125edcd8e6830aa92aac157783ab634358565e7f1ffb9c14fd5
context_sha256: eb3b5260d6230b6415df75a60540faeff0f49c879842aa4b7999793573eccf03
generated_at: 2026-12-14T12:55:00.239804+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/contract-error-declarations.test.ts

## Purpose
A cross-cutting Jest suite that checks the OpenAPI contract declares every error status and code the API can actually answer. The contract is shared byte for byte with the paired frontend and the PHP twin, so an undeclared status means a response their generated types lack. It reads the per-module `openapi.yaml` fragments, not the generated bundle, so a failure points at a line someone edits.

## Key elements
- `operations()` reads each module's `openapi.yaml` under `MODULES_ROOT`. For every operation whose verb is in `METHODS`, it returns the module, route, method and declared response codes.
- `takingAnId()` keeps operations whose path matches `TAKES_AN_ID` (`/\{[^}]*[Ii]d\}/`). It matches the parameter name rather than a list of routes.
- `describe('declared error responses')` holds two tests:
  - A canary test expects more than 40 operations and at least 20 id-taking ones, so an empty sweep cannot pass.
  - A second test requires `404` on every operation with an id in its path. A malformed id gets the same 404 as an unknown one (`requireId`).
- `sendsEnrollment(action, subject)` decides whether a guard would answer `SECOND_FACTOR_ENROLLMENT_REQUIRED`. It tries every preset role, verified and unverified, with an unenrolled stub `AuthContext`. It returns true when `staffRoleWithheld` applies, the role would hold the rule once enrolled, and it does not hold it now.
- `obligationsOf(route)` returns the `{status, code}` pairs a mounted route's guards require:
  - `REAUTH_REQUIRED` (401) from `requireFreshAuth(When)(` guards or a rule's `stepUp`.
  - The rule's `deniedCode` (403).
  - The enrollment code (403).
- `specKey(route)` turns a mounted route into the spec's `METHOD /path/{param}` form.
- `describe('declared error codes')` builds on `errorCodeIndex()`. Its tests:
  - Every catalogue code that is not app-scoped is listed on at least one operation. The idempotency codes are exempt unless some operation takes an `Idempotency-Key` header.
  - Every guard-made code is listed on every operation whose route mounts the guard. Mounted routes that match no spec operation also fail, so the sweep cannot shrink silently.
  - The permission names in an operation's `bearerAuth`/`apiKeyAuth` security scopes match what its route guards ask, in both directions. An entry no mounted guard asks for counts as stale. This test is cut off in the source I was given.
- `jest.mock('@kernel/middlewares/authorizations', …)` swaps in `authGuardsMock()` from `@tests/routes`.

## Relationships
- `@tests/spec-walk` supplies `errorCodeIndex`, `listOperations` and `readSpec`.
- `@tests/contract-routes` (`tests/support/contract-routes.ts`) supplies `everyMountedRoute` and `MountedRoute`, which carry each route's guards and permission asks.
- `@tests/paths` supplies `MODULES_ROOT`.
- `@tests/stub` supplies `asStub`, used to build the fake `AuthContext`.
- `@kernel/permissions` supplies `PRESET_ROLES`, `callerForSubject`, `findRule`, `ruleId` and `staffRoleWithheld`. `@kernel/ability` supplies `holds`. Both are reused so the test never keeps a second list of rules.
- `AuthContext` comes from `@types` (`src/types`).
- The generated request content types are produced by `scripts/contracts/generate-request-content-types.ts`. Sibling `tests/contract/upload-types.test.ts` also sits in the contract-test area.

## Notes
- The 422 on a body or query id is covered by `tests/integration/malformed-ids.test.ts`, not here.
- `GET /account`, `GET /observability/events` and `GET /observability/metrics` are deliberately not asserted. The contract file is shared by three repos, so whether each is an omission or a deliberate shape is for those endpoints to answer.
- The header comment says `tests/support/response-contract.ts` covers the runtime side. It fails any HTTP test whose answer carries a code its operation does not list.
- `ask.action` and `ask.subject` are cast to `never` because the asks come from `requirePermission` mounts that are already typed.
