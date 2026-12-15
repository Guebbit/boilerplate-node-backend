---
source: tests/integration/journeys/an-accounts-whole-security-life.test.ts
source_sha256: 0cd1ad36a9a77662b0177ae91e78136a08e53f838ecd41d17b67f967cb7a65e3
context_sha256: 8fd26ac067edf3e83de8ee6c9ddb52875f53c2d207063c838422ed345c911ccb
generated_at: 2026-12-14T13:10:42.374923+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/journeys/an-accounts-whole-security-life.test.ts

## Purpose
An end-to-end integration journey that follows a single account through its whole security lifecycle: signup behind a human check, TOTP second factor, API key minting, password reset, step-up reauthentication guarding an email change, and the lapse of the two time-limited links (email-change undo and data export). It exists to verify that these features work together, and that the audit trail and mail agree with what happened.

## Key elements
- `ACCOUNT` – fixed fixture: email, username, first and replacement passwords, and the address the account moves to.
- `DAY_MS` – one day in milliseconds, used for clock jumps and key expiry.
- `signIn(email, password, code)` – logs in via `/account/login`, then `/account/login/2fa` with a TOTP code. It returns the 2FA response and the `__Host-session` cookie. The cookie is meant to be turned into a bearer once, because refresh tokens are single-use.
- The single `it(...)` test, "keeps the account safe from signup to the last lapsed link", runs these steps in order:
  1. Sign up with a solved Altcha challenge, verify the email from the mail, then seed an `admin` tenant membership so the account can hold an API key.
  2. Enrol TOTP (setup, confirm). This ends the arming session, so the test asserts a 401 and signs in again with a code.
  3. Mint an API key (`read:WebhookSubscription`) and check it works.
  4. Password reset. Both the old session and the API key then return 401, and an `api-keys.revoked` mail is sent.
  5. Freeze the clock. Make a session stale past 901 s and check that `POST /account/email-change` returns 401 `REAUTH_REQUIRED` with `methods: ['otp']`. Then call `/account/reauth` and complete the email change.
  6. Confirm the new address. After 8 days the undo link returns 422, and the `reap:previous-emails` job returns `{ cleared: 1 }`.
  7. Request an export and check it is downloadable. After 8 more days both the file and the export record return 404, and `reap:account-exports` drops 1 row.
  8. Check that the `/audit` actions and the mail counts match.

## Relationships
- `tests/support/setup-test-db.ts` (`setupTestDb`) provides the database lifecycle.
- `tests/support/contract.ts` is imported for its side effects. `tests/support/body-of.ts` (`bodyOf`) validates the audit response against a response schema.
- `tests/support/http.ts` provides `api`, `loginBearer` and `bearerForCookie`.
- `tests/support/altcha.ts` (`useAltcha`, `solvedChallenge`) supplies the human-check challenge.
- `tests/support/journey-mail.ts` (`useOutboxMail`, `waitForMail`, `mailsTo`) reads the outbox mail and its tokens.
- `tests/support/clock.ts` (`freezeDate`, `advanceDate`) controls time.
- `tests/support/totp.ts` (`codeFor`) generates TOTP codes for a given step offset.
- `tests/support/cookies.ts` (`setCookie`) extracts the session cookie.
- `tests/support/drain.ts` (`runJob`) runs the reaper jobs on demand.
- `src/modules/access/tests/factories.ts` (`seedMembership`) and `src/kernel/access/tenant.ts` (`DEPLOYMENT_TENANT_ID`) grant the admin role.
- `src/modules/account/services/export.ts` (`settleInlineExports`) forces the inline export to finish.
- `tests/support/api.ts` is a graph neighbor, but this file does not import it directly.

## Notes
- The clock is frozen only after the password reset, and it only moves forward. After each jump the test signs in again, because sessions last a day and TOTP codes change every 30 s. Each sign-in uses a `codeFor(secret, n)` step the account hasn't used yet.
- `loginBearer(..., { arm: false })` logs in without arming 2FA, because the admin role was granted after signup.
- The reauth response may carry either `token` (JWT session) or `sessionToken` (cookie session called with a bearer). The test accepts both.
- The mail for revoked API keys is sent after the response from a domain-event handler, so the test waits for it with `waitForMail`.
- Past retention but before the sweep, an export already reads as 404.
- `jest.useRealTimers()` runs in `afterEach`.
