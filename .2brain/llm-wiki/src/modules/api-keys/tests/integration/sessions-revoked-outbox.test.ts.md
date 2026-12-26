---
source: src/modules/api-keys/tests/integration/sessions-revoked-outbox.test.ts
source_sha256: 1e3d15d8da6f327adc483da1f1977ade3cff6cabdfe6dc18ba7738da0788597d
context_sha256: 5fe6407517a2ea8a78f8fd3d19cf74a5be604b33580fa216c439f2a9c96497c3
generated_at: 2026-12-25T00:19:07.546021+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/integration/sessions-revoked-outbox.test.ts

## Purpose
Integration test that verifies `account.sessions_revoked` is delivered through the transactional outbox. The event commits together with the credential write and the epoch bump. If the `api-keys` consumer fails, the relay retries it, so the failure isn't just logged and dropped. All scenarios run over HTTP, the way a real password reset or "logout everywhere" request arrives.

## Key elements
- **Audit port mock**: `jest.mock` replaces `@infrastructure/observability/audit` with `auditPortMock()` from `@tests/ports`. The mock is a full replacement because `recordAudit` closes over its own module's `emitAuditEvent`, so a spy wouldn't work.
- **`compromiseAudits()`**: filters `mockEmitAuditEvent` calls down to `system.api_keys.revoked_on_compromise` events.
- **Setup**: `setupTestDb()` sets up the test DB. `apiKeysModule.onRegistered?.()` installs the credential resolver, as a real boot does. `beforeEach` clears the audit mock and sets `NODE_MAIL_TRANSPORT=log`. `afterEach` calls `jest.restoreAllMocks()`.
- **`adminWithKey()`**: creates a verified admin user, mints an API key through `mint` (`read:WebhookSubscription`, 7-day expiry) using a tenant caller context, and logs in over HTTP. It returns the user, a `Bearer` token and the key secret.
- **`resetWith(token)`**: POSTs to `/account/password/reset/confirm` with the replacement password.
- **`makeDue()`**: sets `nextAttemptAt` to epoch on every outbox row, so the relay doesn't wait out its backoff.
- **`pendingRows()`**: finds the `account.sessions_revoked` outbox rows with status `pending`.
- **Test cases**:
  1. If `apiKeyRepository.revokeMany` rejects once, a password reset still returns 204 and the key stays valid. One row remains pending. After `makeDue` and `relayOutbox()` (`published: 1`), the key is revoked and no pending rows are left.
  2. `DELETE /account/sessions` (logout everywhere) behaves the same way.
  3. If `outboxEventModel.create` fails, the reset returns status >= 400 and no outbox row exists. The old password still logs in (200).
  4. After a redelivery, no revocation is repeated. The published row is set back to `pending` and the relay runs again. There is still exactly one compromise audit.

## Relationships
- `@modules/api-keys/module`, `repository` and `services/api-keys`: the module's `onRegistered` hook, the repository whose `revokeMany` is spied on to inject the failure, and `mint`.
- `@kernel/outbox`: `outboxEventModel`, `relayOutbox` and `settleOutboxNudges` drive and inspect delivery.
- `@kernel/access/tenant` and `@kernel/permissions`: `DEPLOYMENT_TENANT_ID` and `permissionsOfRole('admin')` build the caller context. The `TenantCallerContext` type comes from `@types`.
- `@infrastructure/observability/audit`: mocked to count revocation audits.
- `@modules/users/tests/factories` and `@modules/account/tests/factories`: `createUser`, the password constants, and `plantToken` for seeding reset tokens.
- `@tests/http`, `@tests/setup-test-db`, `@tests/environment` and `@tests/credentials`: the HTTP client, DB setup, environment overrides, and `credentialOf(secret)` to check whether a key still resolves.

## Notes
- Tests call `settleOutboxNudges()` after each request, so the outcome is deterministic before any assertions run.
- The redelivery test relies on the relay delivering at least once. It resets the status by hand to simulate that, and expects the consumer to be idempotent.
