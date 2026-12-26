---
source: src/modules/api-keys/tests/integration/outcomes.test.ts
source_sha256: a0afcbad29e4b4a990a616b75fa10aa4c0ca785d386d831b96a9c08a598349e5
context_sha256: af3b9f4fc50b171ab8511f05fe864643732c5d3aad3ebc7fbad7b7a7e69877eb
generated_at: 2026-12-25T00:18:24.716284+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/integration/outcomes.test.ts

## Purpose
Integration tests that pin what the API-key (credential) service answers, audits and mails: the listing, the one-year expiry ceiling, the wording of refusals, audit rows, and mail locale. They call the service functions directly (the "service door"), because the HTTP-level contract suite is outside the mutation ruler. Permission-subset rules are left to `api-keys.contract.test.ts`.

## Key elements
- `mockOutbox`: an array that collects every mail queued by the mocked `enqueueEmail` (`to`, `subject`, `template`, `data`). It is named `mock*` so the hoisted `jest.mock` can close over it.
- `jest.mock` of `@infrastructure/adapters/mailer`: keeps the real module but replaces `enqueueEmail` with a function that pushes into `mockOutbox`.
- `jest.mock` of `@infrastructure/observability/audit`: replaced wholesale with `auditPortMock()` from `@tests/ports`. The comment says a spy would not work, because `recordAudit` closes over its own module's `emitAuditEvent`.
- `mockEmitAuditEvent`: the typed audit emitter mock that the cases read.
- `beforeEach` / `afterEach`: clear the outbox and audit mock, reset domain events, and call `registerModules(enabledModules)`. After each test they restore real timers and restore mocks.
- `IN_A_WEEK`: a valid expiry inside the ceiling.
- Helpers:
  - `createRealUser(id, locale?)` persists a user through `userRepository`.
  - `contextFor(userId, permissions?, tenantId?)` builds a `TenantCallerContext`. It defaults to `read:WebhookSubscription` and `TEST_TENANT_ID`.
  - `eventually(done)` polls for up to about 2 seconds, for mails the code under test does not await.
  - `auditedAs(action)` filters recorded audit events by action.
  - `mintKey(context, name)` mints a key and throws if the mint is refused.
  - `expireAt(id, date)` edits a stored key's expiry directly through `apiKeyRepository`, because mint refuses past or too-far dates.
- Test groups visible in the provided content:
  - **the one-year ceiling**: `latestExpiry` is a calendar year, not 365 days, including across a leap day. A mint past the ceiling gets a 422 `VALIDATION_ERROR` with the message "A credential may expire at most one year from now." and `details.field: 'expiresAt'`. The exact ceiling is accepted and one millisecond past it is refused.
  - **a past end date**: an expiry a day ago or exactly now is refused with 422, "The end date must be in the future.", and no key row, `ADMIN_API_KEY_MINTED` audit or mail results. One millisecond after now is accepted.
  - **what a refusal says**: an unmintable permission (`readAll:Order`) returns a `VALIDATION_ERROR` with a fixed message and `details.permissions` listing it.
  - **listing**: `list` returns the tenant's keys newest first and excludes other tenants'. Each item reports a status of `active`, `revoked`, `expired` or `suspended` (suspended when the owner is inactive). Further listing cases, covering owners awaiting deletion or soft-deleted, begin at the end of the provided content.

## Relationships
- Under test: `services/api-keys` (`mint`, `revoke`, `list`, `findOwnApiKeys`), `audit` (`apiKeysAuditActions`) and `repository` (`apiKeyRepository`).
- `infrastructure/security/opaque-credential` supplies `latestExpiry`, used to compute and assert the ceiling.
- `infrastructure/observability/audit` is replaced by the audit port mock so emitted audit events can be inspected.
- `@modules/users/tests/factories` provides `userRepository`, used to create and deactivate users. `@modules/users` provides `userService`.
- `@kernel/events` (`resetDomainEvents`, `emitDomainEvent`) and `@kernel/registry` (`registerModules`) reset and re-wire the event and module wiring for each test. `modules.ts` supplies `enabledModules`.
- `@modules/account` exports `ACCOUNT_SESSIONS_REVOKED`, which is imported alongside `@infrastructure/adapters/logger`. Their use falls in the part of the file past the provided content.
- Shared test utilities come from `@tests/setup-test-db`, `@tests/callers`, `@tests/clock` (`freezeDate`) and `@tests/ports`.

## Notes
- The tests use real persistence through `setupTestDb()`. Only the mailer and audit port are mocked.
- Time-sensitive cases call `freezeDate`, and `afterEach` restores real timers.
- "No mail" assertions wait 100 ms before checking, because mail enqueueing is not awaited by the code under test.
