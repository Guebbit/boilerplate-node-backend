---
source: tests/support/customer-routes.ts
source_sha256: f5697d5abaad1e87e7e12fcf95732dff51b57f5165a50d680ebe06638c53a26d
context_sha256: bfcf9b6ce6bb767641ae3d799e4467c622c43df4e7279fa838e3e73736b1fcbe
generated_at: 2026-12-14T13:25:15.336306+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/customer-routes.ts

## Purpose
Decides which seeded role the spec-walking tests should use when calling an operation. Most routes are called as an administrator, so any refusal comes from the controller itself and not from a permission gate. Enrolling a second factor acts on the caller's own account, and an armed administrator would be asked for a code first. Those routes are therefore called as a plain user.

## Key elements
- `CUSTOMER_ROUTE_PREFIX` (module-private): the `/account/2fa` path prefix, which covers enrolling a second factor on the caller's own account.
- `roleReaching(operation)`: takes anything with a `path` (`Pick<Operation, 'path'>`). It returns `'user'` if the path starts with `/account/2fa`, and `'admin'` otherwise.

## Relationships
- Imports the `Operation` type from `tests/support/spec-walk.ts`. This is a type-only import, and the function only reads the `path` field.
- The neighbors `tests/contract/request-contract.test.ts`, `tests/contract/write-methods.test.ts` and `tests/integration/malformed-ids.test.ts` appear in the dependency graph alongside this file. They are presumably the spec-walking suites that use `roleReaching` to pick the role they send as. The file content doesn't show their code.

## Notes
- The match is a plain `startsWith` on the path. A new self-account-only route outside `/account/2fa` would need the prefix constant changed, or another check added, to be sent as `user`.
- The default is `admin`, so only routes under the prefix are exceptions.
