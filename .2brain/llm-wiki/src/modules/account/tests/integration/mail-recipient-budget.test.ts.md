---
source: src/modules/account/tests/integration/mail-recipient-budget.test.ts
source_sha256: c4b86dea9656ccfc4af6d83cd408e142dda95800b7840d0705c7348fc04de869
context_sha256: ba5331194d3a891aa12ff1b64814efaf99802da2519e7bb86ba00ec43f76894d
generated_at: 2026-12-25T00:07:47.239398+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/mail-recipient-budget.test.ts

## Purpose
Integration tests for the per-recipient mail budget, which caps how much mail can be pointed at one mailbox per day. The budget protects the victim of a mail bomb, which a per-caller budget can't do. The tests cover every path that can send mail to a third party. Two are routes whose body names the address (signup and reset). Three are services that pick the recipient themselves (verification resend, pending-email resend, email change).

## Key elements
- `refusals()` reads the `rate_limit_refusals_total` metric for the `mail-recipient` budget label, and returns 0 if none is recorded.
- `withBudget(limit, body)` runs `body` with `NODE_MAIL_RECIPIENT_RATE_LIMIT_MAX` set to `limit`, using `withEnvironmentOverrides`.
- `routeBehindLimiter()` builds an Express app with a `POST /mail` route behind `mailRecipientLimiter`, which answers 200 when the request gets through. It imports `@modules/account/mail-budget` inside `jest.isolateModulesAsync` so each test gets a fresh limiter store.
- `post(app, body)` sends a JSON body to the route and returns the status code.
- `describe('the route door …')` covers these cases:
  - Refusal with 429 once a mailbox has spent its budget.
  - `+tag` and case variants of one address count as the same inbox.
  - Gmail dot variants count as one inbox, and no other provider's do.
  - A different mailbox is unaffected.
  - A refusal carries a `Retry-After` header, a `RATE_LIMITED` error code, `details` of `{ policy, retryAfter }`, and a `RateLimit` header of the form `"mail-recipient";r=0;t=<retry-after>`. It has no `ratelimit-policy` header.
  - An allowed request carries no `RateLimit` header.
  - A body with no usable address (missing, or a non-string email) passes through for validation to handle.
- `describe('the service doors …')` calls `accountService` directly:
  - `requestEmailVerificationFor` is charged to the account's own mailbox. A refusal has status 429 and the same `details` shape as the route.
  - A service-side refusal also increments the refusals metric.
  - `resendPendingEmailVerificationFor` is charged to the pending mailbox.
  - `requestEmailChange` to a spent mailbox returns 429 and leaves `pendingEmail` unset on the stored user.
  - Changing to the current address, or to the address already pending, returns its own 409 rather than a 429.

## Relationships
- `@modules/account/mail-budget` provides `mailRecipientLimiter`, the middleware under test.
- `@modules/account/services` provides `accountService`, which is exercised for the service-side doors.
- `@modules/users/tests/factories` provides `createUser` and `userRepository`. The latter is used to check that nothing was saved after a refused email change.
- `@infrastructure/observability/metrics-rate-limit` provides `rateLimitRefusalsTotal`, which is read to confirm refusals are counted.
- `@tests/setup-test-db` provides `setupTestDb()`, called at module level.
- `@tests/environment` provides `withEnvironmentOverrides`.
- `@tests/callers` provides `testCallerContext` and `sessionCallerContext`.
- `@tests/response` provides `asReject`, which narrows service results to the rejected shape.

## Notes
- The limiter's store lives in module state, so route tests re-import the limiter in an isolated module registry. Without this, counts would leak between tests.
- The budget key is the canonical mailbox. Tests assert that `+tag` suffixes, casing and Gmail dots collapse to one key, while dots on other providers stay distinct.
- Budgets of 1 or 2 are set per test, so assertions depend on each test's own `withBudget` limit.
- Email-change tests create each user with `verifiedAt` set. Each change request is expected to spend one mail from the target mailbox's budget.
