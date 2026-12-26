---
source: src/modules/account/tests/integration/password-change-notice.test.ts
source_sha256: a8b95cc05adb69f3223d7ebce64e5c021d0fe1133c042aa2e9cfd0b79f0b9efd
context_sha256: 53ce292188bdcf9d76be1571ca5a6131177fb0211b8a9e1a9c4df663e2b0458d
generated_at: 2026-12-25T00:08:12.913786+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/password-change-notice.test.ts

## Purpose
Integration test for the notice mailed after a signed-in password change. It checks that exactly one `account.password-changed` mail goes to the account when the change succeeds. It also checks that no such mail goes out when the change is refused, or when the password is changed through a reset instead.

## Key elements
- `mockOutbox`: an array that collects every queued mail as `{ to, template, data }`. It is named `mock*` because `jest.mock` is hoisted and may only close over identifiers with that prefix.
- `jest.mock('@infrastructure/adapters/mailer', ...)`: keeps the real module's exports and replaces `enqueueEmail` with a mock. The mock pushes into `mockOutbox` and resolves, so nothing is actually sent.
- `beforeEach`: empties `mockOutbox` before each test.
- `mailsOf(template)`: returns the queued mails for one template.
- `BREACHED` (`'Password1!'`): a password that is on the bundled breach list and within the length bounds, so only the breach list can refuse it.
- Test cases:
  - A successful `passwordChangeWithCurrent` queues exactly one mail. It goes to `user.email`, its `data.advice` contains "Forgot password", and its data does not contain `linkUrl`.
  - `it.each` runs three refusals: a wrong current password, a mistyped confirmation, and a breached new password. Each returns `success: false` and queues no `account.password-changed` mail.
  - `completePasswordReset` queues no `account.password-changed` mail and exactly one `account.reset-confirm` mail.

## Relationships
- `@modules/account/services` (`src/modules/account/services/index.ts`): provides `accountService`. The tests call `passwordChangeWithCurrent` and `completePasswordReset`.
- `@modules/users/tests/factories`: provides `createUser`, `PASSPHRASE_PASSWORD` and `REPLACEMENT_PASSWORD`.
- `../factories` (`src/modules/account/tests/factories.ts`): provides `plantToken`, used to create a `'password'` reset token (`'reset-link'`, one-hour TTL) for the reset test.
- `@tests/callers` (`tests/support/callers.ts`): provides `sessionCallerContext` for the signed-in change and `testCallerContext` for the reset.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): `setupTestDb()` is called at module level to prepare the test database.

## Notes
- The reset case passes a trailing `true` to `completePasswordReset`. The file doesn't say what that argument means.
- The mailer mock only records calls and does not render templates. The assertions cover recipient, template name and `data` contents only.
