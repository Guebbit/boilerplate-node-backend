---
source: src/modules/account/tests/contract/lifecycle.contract.test.ts
source_sha256: 784051caa23c0424a51b8d3463831155f3675163476fac214d13f2ed144ccab1
context_sha256: 1f713e00c80aab8a498715e8e303f34d5406875b0a860ba1771e99658e70f502
generated_at: 2026-12-14T11:26:54.265641+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/contract/lifecycle.contract.test.ts

## Purpose
Contract tests for the account-lifecycle endpoints that `api.contract.test.ts` doesn't cover: scheduled deletion and restore, password-reset request, logout-everywhere, the breach check, and the expired-token sweep. Each success path runs for real. The mailed one-time token is read back out of the mocked mail queue, so the response checked against the spec is the one a real client would receive.

## Key elements
- **`jest.mock('@infrastructure/adapters/mailer')`**: keeps the real module but replaces `enqueueEmail` with a resolved `jest.fn()`. Tests inspect its calls. `beforeEach` clears it.
- **`queued(template)`**: uses `eventually` to wait until a mail with that template name has been enqueued. It is needed because `POST /account/password/reset` responds before the mail is queued, so response time can't reveal whether an address is registered.
- **`mailedToken(template)`**: takes the newest queued mail of that template (`findLast`), pulls `#token=...` out of its `linkUrl` payload, and URL-decodes it. It throws if no token is found.
- **`mailedGreeting(template)`**: returns the `greeting` field of the newest queued mail of that template, or `''`.
- **Test groups**:
  - `DELETE /account` and `POST /account/restore`:
    - Deletion returns 202 and sets `deletedBy: 'owner'`.
    - Restore with the mailed `account.deletion-scheduled` token returns 204 and clears `deletedAt`.
    - An unknown token returns 422.
  - `POST /account/password/reset`:
    - A known address returns 204 and a token is mailed (`account.reset-request`).
    - An unknown address gets the same status, body, `set-cookie` and `etag` as a known one, and nothing is queued. This is the no-enumeration check.
    - An invalid email returns 422.
  - The name in a mailed greeting:
    - A verified address's reset mail includes the username.
    - An unverified address's reset mail gets the generic `'Hello!'`.
    - The signup verification mail (`account.verify-request`) always gets `'Hello!'`.
  - `DELETE /account/sessions`: returns 204 and leaves no session rows.
  - `POST /account/password/check`: a breached password returns 200 with `breached: true`, a clean one returns 200, and an empty one returns 422.

## Relationships
- `@tests/contract` is imported for its side effects. It presumably wires up the spec-conformance checks the "matches the contract" tests rely on.
- `@tests/setup-test-db` provides `setupTestDb()`, which sets up the test database.
- `@tests/http` provides `api()` (the HTTP client) and `authenticateAs('user')` (returns a user and a bearer header).
- `@tests/eventually` supplies the polling helper behind `queued` and the 200 ms wait in the enumeration test.
- `@tests/problem` supplies `withoutInstance`, which strips the per-request instance from problem bodies before comparison.
- `@modules/users/tests/factories` supplies `createUser` and `userRepository`, used to seed users and to read back `deletedBy` and `deletedAt`.
- `../factories` (account test factories) supplies `sessionRowsOf`, used to check that sessions were removed.
- `@infrastructure/adapters/mailer` is the mocked mail queue port.

## Notes
- The enumeration test waits a full 200 ms with `eventually(() => false, 200)`, so "nothing was queued" is a real finding and not a race. It excludes the RateLimit headers because they count per caller.
- The `@module` header mentions the expired-token sweep, but no test for it appears in this file.
- Mail payloads are read positionally: `[, templateName, payload]`, with `linkUrl` and `greeting` in the payload.
- The greeting tests exist because `username` is free text. Printing it in mail to an unproven address would let a caller put arbitrary text in a stranger's inbox from the operator's domain.
