---
source: src/modules/api-keys/tests/integration/revoked-by-account.test.ts
source_sha256: 7025189ddd5c681cbf523d91a3f8a4532bc18a3ae34415f2f2afd5f7d7a5e7c7
context_sha256: a5b64a5148096d267c6a24b50978f941f0c3e580abe573e7b6ff927173699e43
generated_at: 2026-12-25T00:18:51.617502+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/integration/revoked-by-account.test.ts

## Purpose
Integration test proving that the `account` module emits `account.sessions_revoked` at the points where the session epoch moves, and that the api-keys module reacts correctly. It drives real HTTP routes (logout everywhere, password reset, email-change undo, and others) and checks whether the keys a person minted are revoked. It also checks that a key waits out a scheduled account deletion. Event handling itself is covered elsewhere, in `api-keys.contract.test.ts`.

## Key elements
- **`jest.mock` of the audit port**: uses `auditPortMock()` from `@tests/ports`, so `observePort` can resolve a plain `jest.fn()`.
- **`jest.mock` of the mailer adapter**: replaces `enqueueEmail` with a function that pushes `{ to, template, data }` into `mockOutbox`. The variable is named `mock*` for `jest.mock` hoisting.
- **`setupTestDb()` and `apiKeysModule.onRegistered?.()`**: set up the test DB and install the credential resolver, as a real boot does.
- **`adminWithKey()`**: creates a verified admin, builds a `TenantCallerContext` in the deployment tenant, mints a `read:WebhookSubscription` key through `mint`, and logs in over HTTP. It returns `{ user, context, bearer, secret }`.
- **Describe `keys end with the sessions that may be compromised`** covers these cases:
  - Logging out everywhere (`DELETE /account/sessions`) revokes the keys. A key-manager admin with an armed authenticator is mailed an `api-keys.replace` message containing "may be compromised".
  - Delivering the stored outbox event a second time leaves a replacement key minted after the first delivery alone, and sends no `api-keys.revoked` mail.
  - A completed password reset revokes the keys.
  - Undoing an email change revokes the keys and mails the restored (previous) address. A held restore transaction (`holdRestoreOpen`) shows nothing is mailed before commit.
  - A replayed refresh token signs every device out (the session rows are empty, response 401) but leaves the keys alone.
  - An ordinary password change, which needs the current password, leaves the keys alone.
- **Describe `keys wait out a scheduled account deletion`**: after `DELETE /account` (202) and after `/account/restore` (204), the key still resolves.
- **`MINT_BODY`**: the start of a mint request body (`name: 'raced'`) for a later part of the file that is not visible here.

## Relationships
- **`@modules/account`**: supplies `ACCOUNT_SESSIONS_REVOKED`. The account factories (`@modules/account/tests/factories`) supply `epochOfAccount`, `plantToken`, `sessionRowsOf`, `fireEndingRoute`, `holdRestoreOpen`, `signInAs`, `SESSION_MODES` and `FRONTEND_ORIGIN`. `session-mode.ts` is a graph neighbor.
- **`@kernel/events` and `@kernel/outbox`**: `emitDomainEvent` re-delivers the stored payload. `outboxEventModel` reads the stored row. `settleOutboxNudges` waits for the relay to deliver.
- **`@modules/api-keys/services/api-keys`**: `mint` creates keys. `module.ts` provides `onRegistered`. `model.ts`, `repository.ts` and `audit.ts` (`apiKeyModel`, `apiKeyRepository`, `apiKeysAuditActions`) are imported, along with `@infrastructure/observability/audit` as `auditPort`.
- **`@modules/users`**: `createUser`, `userRepository`, `PLAIN_PASSWORD` and `REPLACEMENT_PASSWORD` come from the users test factories.
- **`@kernel/access/tenant` and `@kernel/permissions`**: `DEPLOYMENT_TENANT_ID` and `permissionsOfRole` build the caller context.
- **`@tests/*` helpers**: `api`, `credentialOf`, `cookieHeader`, `setEnvironment`, `armAuthenticator`, `eventually`, `gated` and `observePort`.

## Notes
- Events travel through the outbox, so cases call `settleOutboxNudges()` before asserting.
- The email-undo mail is fire-and-forget, so the test also polls with `eventually`.
- The suite's `afterEach` releases any held transaction and restores mocks, so a failed case does not leave it open.
- Only a deliberate act ends a key: "log out everywhere", a reset or an email-change undo. A refresh-token replay and an ordinary password change do not.
- Only a ban suspends a key. A scheduled deletion does not.
