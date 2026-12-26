---
source: src/modules/account/tests/integration/export.test.ts
source_sha256: 213f2dbb3c5bbc5ece2a719a0221ae5ca2d14dc3478669ce9dce107ce449dd9a
context_sha256: 4f23828f79c75f23fba24ca5087eccd81872b3ae3fa3d5b1b027fbc9edd9f1ca
generated_at: 2026-12-25T00:06:16.729872+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/export.test.ts

## Purpose
Integration test suite for the account data export treated as a job. It covers four steps: a request records a row and queues a build, the worker writes the file and mails a link, a download streams the file to its owner, and erasure or the reaper removes row and file together. It uses real Mongo, a real temporary export directory and the real services. Only the mail queue and the audit port are faked, and both are captured. The HTTP side of the same flow is covered by `src/modules/users/tests/contract/api.contract.test.ts`.

## Key elements
- **`mockOutbox`**: captures every mail passed to a mocked `enqueueEmail` from `@infrastructure/adapters/mailer`. Each entry holds `to`, `template`, `data` and `urgent`.
- **`mockAudit`**: captures the fields passed to a mocked `recordAudit` from `@infrastructure/observability/audit`. It records only when a context is given.
- **`setupTestDb()`**: sets up the test database.
- **Lifecycle hooks**: `beforeAll` saves the registered personal-data sections. `beforeEach` creates a temp dir, sets `NODE_ACCOUNT_EXPORT_STORE_PATH` to it and clears both capture arrays. `afterEach` calls `settleInlineExports()`, restores the sections, restores mocks and deletes the temp dir.
- **Helpers**:
  - `section(name, value)` builds a fixed-value `PersonalDataSection`.
  - `basicSections()` returns a profile section and a cart section.
  - `requestFor(overrides)` creates a verified user and requests an export, throwing if it is refused.
  - `fileOf(name)` reads an export file from the temp dir.
  - `downloadOf(userId)` streams `openOwnExport` to text, or returns `undefined` when there is nothing to send.
  - `gate()` returns a profile section that blocks the build until `release()` is called.
  - `exportDueIn(email, millis)` makes a ready export and moves its `expiresAt`.
- **Visible test groups**:
  - "what the export holds of the users module" checks that linked OAuth providers and armed two-factor methods are listed with no secret.
  - "the profile section of the export" checks several things:
    - Fields the schema excludes from plain reads, such as backup codes, `reauthCode` and `tokensValidAfter`, do not appear in the file.
    - The phone is shown readable and `purgeAt` is included.
    - A phone ciphertext copied from another account makes the export fail, logs an error and increments the failure counter.

## Relationships
- **`services/export`**: supplies `requestExport`, `openOwnExport`, `readOwnExport` and `settleInlineExports`.
- **`services/export-job`**: supplies `runExportJob`.
- **`services/export-rows`**: supplies `reapExpiredExports`.
- **`services/personal-data-registry`**: `personalDataSections` and `setPersonalDataSections` let cases swap in their own sections and restore the originals afterwards.
- **`@kernel/registry`**: supplies the `PersonalDataSection` type.
- **`account/repository` and `account/model`**: `accountExportRepository` and `accountExportModel` give access to the stored rows. For example, `exportDueIn` uses `updateOne` on the model to set `expiresAt`.
- **`account/metrics`**: `accountExportFailedTotal` is used to check failure counts.
- **`kernel/outbox`**: `outboxEventModel` is imported for outbox assertions.
- **`infrastructure/adapters/logger`**: the `logger` is imported and its `error` method is spied on and silenced in the failure case.
- **`users/repository`, `users/tests/factories` and `users/friends/account`**: `createUser`, `eraseAsScheduled`, `userRepository` and `accountUserService` set up users and their data. `updateOwnProfile` is used to store a phone.
- **`tests/support` (`@tests/*`)**: the helpers `setEnvironment`, `withEnvironmentOverrides`, `asReject` and `testCallerContext`, plus `setupTestDb`, come from here.
- **`@tests/http`**: imported for its side effect. It builds the app, which installs the real section list and erasers.

## Notes
- No broker runs in tests. Builds run inline after the request resolves, so `settleInlineExports()` is the "wait for the worker" step. Every `afterEach` also calls it.
- Each case gets its own temp export directory through the `NODE_ACCOUNT_EXPORT_STORE_PATH` environment variable.
- The `mock*` prefix on the capture arrays is needed so the hoisted `jest.mock` factories may reference them.
- Cases that install custom sections rely on `afterEach` to restore the originals. The app's real sections come from the `@tests/http` import.
