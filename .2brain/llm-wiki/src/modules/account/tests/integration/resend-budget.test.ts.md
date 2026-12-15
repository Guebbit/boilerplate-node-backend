---
source: src/modules/account/tests/integration/resend-budget.test.ts
source_sha256: 0fb36aad18f8b1b45625b858ba4ed5e7dccfccbe55a46db881d3adb7914150be
context_sha256: a210a4338726821e33104707d7086f0afb09288598b4dac65fe2e84b0d25e733
generated_at: 2026-12-14T11:33:59.290623+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/resend-budget.test.ts

## Purpose
An integration test that checks the "signed-in credential budget" is spent only by wrong passwords on `/reauth` and `/password`. A refused mail resend (cooldown) takes no secret, so it must not spend that budget. The test goes through the real app and reads each budget's remaining count from the `RateLimit` response header.

## Key elements
- `signedInRemaining(response)`: Parses the `RateLimit` header with the regex `"credentials-signed-in";r=(\d+)` and returns the remaining count as a number. It throws an `Error` if the header has no signed-in budget.
- `describe('a refused resend and the signed-in credential budget')`: contains one test, `leaves the budget /reauth spends untouched`.
  - Creates an `unverified` user, logs in via `POST /account/login`, and keeps the bearer token.
  - Sends a wrong-password `POST /account/reauth` (`method: 'password'`) to read the remaining budget (`before`).
  - Calls `POST /account/email-verification/resend` twice. The first call is expected to return 200 and the second 429 (refused).
  - Sends another wrong `/reauth` and reads the remaining budget (`after`).
  - Asserts the refused resend's `ratelimit` header does not contain `credentials-signed-in`.
  - Asserts `after === before - 1`. Only the second wrong reauth spent budget, and the refused resend spent none.

## Relationships
- `@tests/http` (`tests/support/http.ts`): provides `api()`, used for all requests against the real app.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): `setupTestDb()` is called at module level to prepare the test database.
- `@modules/users/tests/factories` (`src/modules/users/tests/factories.ts`): `createUser({}, 'unverified')` creates the user, and `PLAIN_PASSWORD` is used for login.
- `tests/support/api.ts` is a graph neighbor, but this file does not import it directly.

## Notes
- The test depends on the order of requests. The first resend must succeed (200) so that the second hits the cooldown (429).
- The wrong-password `/reauth` is used as the probe for the budget. Each probe spends one unit, so the expected difference between the two probes is exactly 1.
