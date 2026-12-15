---
source: src/modules/api-keys/tests/integration/outcomes.test.ts
source_sha256: e3ac2452e9a1149eee8a470e505cf8b362ccb4cbafbfca582b5476923bc95ab3
context_sha256: e56f0e475c38c896cd14fe57e0188f32560b157e86e457c1223e5f9a241ef54e
generated_at: 2026-12-14T11:47:54.150307+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/integration/outcomes.test.ts

## Purpose
Integration tests for what the API-key (credential) service answers, audits and mails. They cover listing, the one-year expiry ceiling, the wording of refusals, audit rows and mail locale. They pin these outcomes at the service door because the HTTP-level contract suite is outside the mutation ruler. Permission-subset rules are owned by `api-keys.contract.test.ts`.

## Key elements
- **`mockOutbox`**: array that collects every mail queued, newest last. The `mock` prefix lets the hoisted `jest.mock` close over it.
- **Mailer mock**: `jest.mock` of `@infrastructure/adapters/mailer`. It keeps the real module and replaces `enqueueEmail` with a function that pushes `{to, subject, template, data}` into `mockOutbox`.
- **Audit port mock**: `@infrastructure/observability/audit` is replaced with `auditPortMock()` from `@tests/ports`. `mockEmitAuditEvent` is a typed handle on its `emitAuditEvent`.
- **Setup**: `setupTestDb()`. `beforeEach` clears the outbox and audit mock, calls `resetDomainEvents()` and runs `registerModules(enabledModules)`. `afterEach` restores real timers and mocks.
- **Helpers**:
  - `IN_A_WEEK`: a valid expiry one week out.
  - `createRealUser(id, locale?)`: persists a user through `userRepository`.
  - `contextFor(userId, permissions, tenantId)`: builds a `TenantCallerContext` for a non-system, restricted tenant caller. The default permission is `read:WebhookSubscription` and the default tenant is `TEST_TENANT_ID`.
  - `eventually(done)`: polls for up to about 2 s, for mails the code under test does not await.
  - `auditedAs(action)`: filters the recorded audit events by action.
  - `mintKey(context, name)`: mints a key and returns its data, or throws.
  - `expireAt(id, date)`: edits a stored key's expiry directly through `apiKeyRepository`, because `mint` refuses past or too-far dates.
- **Test groups visible**:
  - *the one-year ceiling*: `latestExpiry` is a calendar year, not 365 days, across a leap day. A mint at the ceiling succeeds, one millisecond past it is refused, and an expiry past it gets a 422 `VALIDATION_ERROR` with the message "A credential may expire at most one year from now."
  - *a past end date*: an expiry of exactly now or earlier is refused with a 422 on the `expiresAt` field. The refusal leaves no key, no `ADMIN_API_KEY_MINTED` audit and no mail. One millisecond ahead is accepted.
  - *what a refusal says*: ungrantable permissions are named in `details.permissions`.
  - *listing*: lists only the caller's tenant, newest first. Each item has a status of `active`, `revoked`, `expired` or `suspended`. A revoked key whose minter is also banned still reads `revoked`. The tests also check ordering by a requested field.

## Relationships
- Calls `mint`, `list`, `revoke`, `findOwnApiKeys` and `latestExpiry` from `services/api-keys`.
- Uses `apiKeyRepository` to load and save keys, and `apiKeysAuditActions` for audit action names.
- Uses `userRepository` (via `@modules/users/tests/factories`) to create and deactivate users. It imports `userService` from `@modules/users`.
- Imports `resetDomainEvents` and `emitDomainEvent` from `@kernel/events` and `registerModules` from `@kernel/registry`. It registers `enabledModules` from `src/modules.ts`. It also imports `ACCOUNT_SESSIONS_REVOKED` from `@modules/account`, and `logger` from the logger adapter. The visible portion does not use these three.
- Mocks the audit port in `src/infrastructure/observability/audit.ts` and the mailer adapter.
- Uses `TenantCallerContext` from `@types`, which is the auth-context type.
- Test utilities come from `@tests/*`: `setup-test-db`, `callers`, `clock` (`freezeDate`) and `ports`.

## Notes
- The audit mock replaces the module outright rather than spying. `recordAudit` closes over its own module's `emitAuditEvent`, so a spy would miss its calls.
- Mints made in other tenants use `contextFor` with a different `tenantId`, which checks listing isolation.
- Time-sensitive cases call `freezeDate`, and `afterEach` restores real timers.
- Some assertions wait on a fixed 100 ms delay, or use `eventually`, to let un-awaited mail enqueues settle.
