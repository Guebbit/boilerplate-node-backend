---
source: src/modules/account/tests/integration/export.test.ts
source_sha256: 77b5e7141b7ab84b7848d254d56eea45e1c90ab6c179c41cc6eeed94bef72016
context_sha256: 4f23828f79c75f23fba24ca5087eccd81872b3ae3fa3d5b1b027fbc9edd9f1ca
generated_at: 2026-12-14T11:30:55.893692+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/export.test.ts

## Purpose
Integration test for the account data export treated as a job. Asking for an export records a row and queues a build. The worker writes the file and mails a link. A download streams the file to its owner. Erasure and the reaper remove the row and file together. It runs against real Mongo, a real temporary export directory and the real services. The only fakes are the mail queue and the audit port, and both are captured in memory. The HTTP side of the same flow is covered by `src/modules/users/tests/contract/api.contract.test.ts`.

## Key elements
- **`mockOutbox` / `jest.mock('@infrastructure/adapters/mailer')`**: replaces `enqueueEmail` and records `to`, `template`, `data` and `urgent` for each mail. The rest of the mailer module stays real.
- **`mockAudit` / `jest.mock('@infrastructure/observability/audit')`**: replaces `recordAudit` and captures the fields whenever a context is passed.
- **`setupTestDb()`**: sets up the test database.
- **`beforeEach` / `afterEach`**:
  - `beforeEach` creates a temp directory (`root`), points `NODE_ACCOUNT_EXPORT_STORE_PATH` at it, and clears the captured mail and audit lists.
  - `afterEach` calls `settleInlineExports()`, restores the original personal-data sections, restores mocks, and deletes the directory.
- **`section(name, value)` and `basicSections()`**: build fixed `PersonalDataSection`s. The basic set is a `profile` section and a `cart` section.
- **`requestFor(overrides)`**: creates a verified user, calls `requestExport`, and throws if the request is refused.
- **`fileOf(name)`**: reads a finished export file from `root`.
- **`downloadOf(userId)`**: calls `openOwnExport` and returns the streamed text, or `undefined` when there is nothing to send.
- **`gate()`**: returns a `profile` section that blocks the build until `release()` is called.
- **`exportDueIn(email, millis)`**: builds a ready export, then sets its `expiresAt` relative to now. It is used for expiry and reaper cases.
- **Test groups visible in this excerpt**:
  - "what the export holds of the users module": the export lists linked OAuth providers and enrolled 2FA methods, and the TOTP secret never appears in the file.
  - "the profile section of the export":
    - Fields the schema keeps out of plain reads (`select: false` fields such as backup codes, reauth code, MFA state and `tokensValidAfter`) are absent from the profile.
    - The phone is shown readable and `purgeAt` is included.
    - An unreadable stored phone fails the export, which is checked through the `failedCount()` helper. The phone ciphertext is copied from another account, so the id bound into it no longer matches.

## Relationships
- **Code under test**:
  - `services/export`: `requestExport`, `openOwnExport`, `readOwnExport`, `settleInlineExports`.
  - `services/export-job`: `runExportJob`.
  - `services/export-rows`: `reapExpiredExports`.
  - `services/personal-data-registry`: `personalDataSections` and `setPersonalDataSections`, used to swap sections in and out.
- **Persistence and observability**:
  - `repository` (`accountExportRepository`) and `model` (`accountExportModel`) are used to inspect and alter export rows.
  - `metrics` (`accountExportFailedTotal`) is read to check failure counts.
  - `@kernel/outbox` (`outboxEventModel`) is used for outbox assertions.
  - `logger` is spied on, with `error` silenced, in failure cases.
- **Users module**:
  - `users/repository` (`userRepository`) and `users/tests/factories` (`createUser`, `eraseAsScheduled`) create and mutate accounts.
  - `users/friends/account` (`accountUserService`) updates the profile and phone.
- **Kernel and test support**:
  - `@kernel/registry` supplies the `PersonalDataSection` type.
  - `tests/support/callers` (`testCallerContext`), `tests/support/environment` (`setEnvironment`, `withEnvironmentOverrides`) and `@tests/response` (`asReject`) are shared helpers.
  - `@tests/http` is imported for its side effects only.

## Notes
- No broker runs in tests, so every build runs inline after the request resolves. Call `settleInlineExports()` before asserting on the file, mail or row.
- Importing `@tests/http` builds the app. That runs every module's `onRegistered`, which installs the real section list and the real erasers. `beforeAll` captures the section list, and `afterEach` restores it.
- The `mock*` prefix on the capture arrays is deliberate. It lets the hoisted `jest.mock` factories close over them.
- Tests check that secrets and `select: false` fields stay out of the export file. They plant distinctive `marker-*` values and assert that none appear anywhere in the serialized profile.
