---
source: src/modules/api-keys/tests/integration/sessions-revoked-outbox.test.ts
source_sha256: 12518eaf9d4f863aa4161632262c09d4e2b9edc288316d4af5b0984435f62506
context_sha256: 5fe6407517a2ea8a78f8fd3d19cf74a5be604b33580fa216c439f2a9c96497c3
generated_at: 2026-12-14T11:48:40.944472+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/integration/sessions-revoked-outbox.test.ts

## Purpose
Integration test verifying that the `account.sessions_revoked` event travels through the transactional outbox. The event commits together with the credential write and epoch bump, and a failing `api-keys` consumer is retried by the relay rather than logged and dropped. Scenarios are driven over HTTP, the way a real password reset and a "logout everywhere" arrive.

## Key elements
- **Audit port mock**: `jest.mock` replaces `@infrastructure/observability/audit` with `auditPortMock()` from `@tests/ports`. It is replaced rather than spied on because `recordAudit` closes over its own module's `emitAuditEvent`.
- **`mockEmitAuditEvent` / `compromiseAudits()`**: typed handle on the mocked emitter. `compromiseAudits()` filters its calls to the `system.api_keys.revoked_on_compromise` action.
- **`setupTestDb()`** and **`apiKeysModule.onRegistered?.()`**: set up the test DB and install the credential resolver, as a real boot does.
- **`adminWithKey()`**: creates a verified admin user, builds a tenant `TenantCallerContext` (with `permissionsOfRole('admin')`), mints an API key via `mint` (`read:WebhookSubscription`, 7-day expiry), and logs in over HTTP. It returns `{ user, bearer, secret }`.
- **`resetWith(token)`**: posts to `/account/password/reset/confirm` with the replacement password.
- **`makeDue()`**: sets `nextAttemptAt` to epoch on all outbox rows, so the relay skips its backoff.
- **`pendingRows()`**: queries pending `account.sessions_revoked` outbox rows.
- **Test cases**:
  - A throwing consumer (`apiKeyRepository.revokeMany` rejects once) leaves the row pending and the key alive. After `makeDue()` and `relayOutbox()`, the key is revoked and no row is pending.
  - Logout everywhere (`DELETE /account/sessions`) behaves the same way.
  - A rollback, with `outboxEventModel.create` failing, leaves no outbox row and the response status is >= 400. The old password still logs in.
  - A redelivery (published row reset to `pending`, then `relayOutbox()`) yields no second compromise audit.

## Relationships
- `@kernel/outbox` supplies `outboxEventModel`, `relayOutbox`, and `settleOutboxNudges`, the core of what is under test.
- `@modules/api-keys/module` provides `onRegistered`. `@modules/api-keys/services/api-keys` provides `mint`.
- `@modules/api-keys/repository` provides `apiKeyRepository`, whose `revokeMany` is spied on to simulate a consumer failure.
- `@modules/users/tests/factories` provides `createUser` and the password constants. `@modules/account/tests/factories` provides `plantToken` for reset tokens.
- `@kernel/access/tenant` (`DEPLOYMENT_TENANT_ID`), `@kernel/permissions` (`permissionsOfRole`), and the `TenantCallerContext` type from `@types` build the caller context.
- `@tests/http` (`api`), `@tests/credentials` (`credentialOf`), and `@tests/environment` (`setEnvironment`) are the test support helpers.
- `@infrastructure/observability/audit` is mocked so audit emissions can be counted.

## Notes
- `settleOutboxNudges()` is awaited after each HTTP call so the outbox's immediate delivery attempt finishes before the assertions run.
- `beforeEach` sets `NODE_MAIL_TRANSPORT` to `log`. `afterEach` calls `jest.restoreAllMocks()` to undo the repository and model spies.
- The redelivery test relies on at-least-once relay semantics. It asserts idempotence by checking that the audit count stays at 1.
