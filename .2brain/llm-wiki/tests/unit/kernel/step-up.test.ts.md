---
source: tests/unit/kernel/step-up.test.ts
source_sha256: 9082124ca6ec3ec7121b1b895602f0fa362a831e4a8a03e179e0fad84486f88f
context_sha256: b202410d0cdebb2e59210173d3d5c497b9fb32745960cbacb551f602c037b504
generated_at: 2026-12-24T23:43:14.714021+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/step-up.test.ts

## Purpose
Unit tests for step-up (fresh re-authentication) behavior on the "empty tier", where no rule in `shared/authorization-keys.generated.yaml` declares `stepUp`. They check that `requirePermission` never challenges in that tier and that `requireFreshAuth` and `requireFreshAuthWhen` refuse credentials that cannot step up. Cases that need a rule demanding step-up (a stale session being challenged, the challenge being audited) are deferred to the first fork that declares one.

## Key elements
- **`jest.mock('@infrastructure/observability/audit')`**: keeps the real module but replaces `emitAuditEvent`, `recordAudit` and `recordAuditLine`.
  - `recordAudit` and `recordAuditLine` are rebuilt on `actual.buildAuditEvent` and routed to the `emitAuditEvent` and `logAuditLine` spies. The real ones close over the module's own `emitAuditEvent`, so overriding only that export would not catch them.
- **`emitAuditEvent` / `logAuditLine`**: `jest.fn()` spies. The first stands for audit rows, the second for log-only lines with no stored row.
- **`makeRequest(context)`**: builds a stub `Request` with `authContext`, a tenant-scope `caller`, path `/notes/n1` and method `DELETE`.
- **`makeResponse`**: alias of `makeResponseStub`.
- **`makeTokenRequest()`**: builds a personal-token request. It has `credentialKind: 'personal_token'`, `authTime: 0`, empty `amr` and `tokenRules: ['update:Note']`.
- **`auditedReason()`**: returns `metadata.reason` from the first `emitAuditEvent` call, or `undefined`.
- **Test groups:**
  - A key without step-up lets an ancient session (`authTime: 0`) through.
  - `requireFreshAuth` with no session: an API key gets 403 `FORBIDDEN` and an audit with reason `credential_cannot_step_up`. A request with no caller gets 401, with no audit row and one `logAuditLine` call.
  - A personal token passes `requirePermission` for a rule without step-up. It gets 403 with no `WWW-Authenticate` header from `requireFreshAuth`. `requireFreshAuthWhen` passes it when the predicate is false and gives 403 when the predicate is true. It is still 403 when its context looks freshly logged in.
  - A caller with no `credentialKind` gets 403 from `requireFreshAuth`. The same request passes once `credentialKind` is `'session'`.

## Relationships
- Exercises `requirePermission`, `requireFreshAuth` and `requireFreshAuthWhen` from `src/kernel/middlewares/authorizations.ts`.
- Uses `callerInScope` from `src/kernel/permissions.ts` to build the stub callers.
- Uses the `AuthContext` type from `src/types` (`auth-context.ts`).
- Uses `asAdmin` from `tests/support/callers.ts`, `makeResponseStub` from `tests/support/express.ts` and `asStub` from `tests/support/stub.ts`.

## Notes
- The file carries a `// requires-module: notes` header.
- Only `emitAuditEvent` is cleared in `beforeEach`. `logAuditLine` is never cleared, so its call count carries across tests.
- The "no caller" test asserts `logAuditLine` was called once. That count is only reliable if no earlier test calls `recordAuditLine`.
- Some imports use aliases (`@tests/express`, `@tests/stub`, `@kernel/...`) and `asAdmin` uses a relative path.
