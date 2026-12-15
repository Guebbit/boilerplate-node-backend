---
source: tests/unit/kernel/step-up.test.ts
source_sha256: 47287f69857cffb3dd2cc2c53c53f0eecccaa496085d84782c87f714f309410a
context_sha256: 1e72e7e6b3f51885d00a552c7fed58b962109f1bb88604461175bde3e32cd714
generated_at: 2026-12-14T14:01:43.873283+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/step-up.test.ts

## Purpose
Unit tests for key-driven step-up authentication. `requirePermission` reads a `stepUp` setting for each permission key from `shared/authorization-keys.generated.yaml`, and `requireFreshAuth` handles the case where no session exists. The file asserts two properties. A caller who could never perform the action is refused (403) and not challenged. Every step-up demand is audited. The file requires the `users` module (`// requires-module: users`).

## Key elements
- **`emitAuditEvent` / `logAuditLine`**: `jest.fn()` spies. `emitAuditEvent` stands in for the stored-row audit emitter. `logAuditLine` stands in for the log-only emitter, which writes a line with no stored row.
- **`jest.mock('@infrastructure/observability/audit')`**: keeps the real module but overrides `emitAuditEvent`, `recordAudit` and `recordAuditLine`. The real `recordAudit` and `recordAuditLine` close over the module's own `emitAuditEvent`, so the override alone would not catch them. The mock rebuilds the event with `actual.buildAuditEvent` and sends it to the matching spy. A missing context is a no-op.
- **`NOW()`**: current epoch seconds, matching how a token's `authTime` claim is expressed.
- **`makeRequest(context)`**: builds a stubbed Express `Request`. It sets `authContext`, a `tenant`-scoped `caller` (from `callerInScope`), `path: '/users/u1'` and `method: 'DELETE'`.
- **`makeResponse`**: an alias for `makeResponseStub`.
- **`auditedReason()`**: returns `metadata.reason` from the first `emitAuditEvent` call.
- **`describe('a key that demands step-up')`**, which uses `requirePermission('delete', 'User')`:
  - A fresh admin passes through to `next`.
  - A stale session (24h old) gets a 401, not a 403, and `next` is not called.
  - The tier window is read on each request. With `NODE_REAUTH_TIME_CRITICAL=60` and an `authTime` 61s old, the error details carry `{ maxAge: 60 }`.
  - The challenge has two forms. One is a `WWW-Authenticate` header containing `insufficient_user_authentication`. The other is an `errors[].code` of `REAUTH_REQUIRED`.
  - The demand is audited as `security.reauth_required` with outcome `failure` and metadata `permission: 'delete:User'` and `tier: 'critical'`.
  - A customer without the key gets a 403 and a `security.forbidden` audit event.
- **`describe('a key that does not demand step-up')`**: `update:User` lets an admin with `authTime: 0` through.
- **`describe('requireFreshAuth with no session on the request')`**, which uses `requireFreshAuth('critical')`:
  - A request carrying a `credentialId` (an API key) gets a 403 with code `FORBIDDEN`. It is audited with reason `credential_cannot_step_up`, and `next` is not called.
  - A request with no caller gets a 401. It is logged through `logAuditLine` only, with no `emitAuditEvent` row.

## Relationships
- **`@kernel/middlewares/authorizations`**: the code under test (`requirePermission`, `requireFreshAuth`).
- **`@kernel/permissions`**: supplies `callerInScope`, used to build the stub `caller`.
- **`@types` (`AuthContext`)**: types the context passed to `makeRequest`.
- **`tests/support/callers`**: `asAdmin` and `asCustomer` build the auth contexts.
- **`tests/support/express`**: `makeResponseStub`.
- **`tests/support/stub`**: `asStub`, which casts partial objects to `Request` and `NextFunction`.
- **`tests/support/environment`**: `withEnvironmentOverrides`, which sets the reauth window.

## Notes
- The audit mock exists because `recordAudit` and `recordAuditLine` bypass a plain `emitAuditEvent` override. A new audit helper that closes over the real emitter would need the same rerouting.
- `beforeEach` clears only `emitAuditEvent`. `logAuditLine` is not cleared between cases.
- The tier-window test returns `Promise.resolve()` from the `withEnvironmentOverrides` callback to satisfy its signature. The assertions inside run synchronously.
- Imports mix the `@tests/...` alias with a relative path (`../../support/callers`).
