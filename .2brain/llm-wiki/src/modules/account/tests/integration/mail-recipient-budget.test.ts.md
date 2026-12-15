---
source: src/modules/account/tests/integration/mail-recipient-budget.test.ts
source_sha256: b6cf1c0fbabf8f0b4031c0b27a9202f23634923d8243edd451c1011e626fb35c
context_sha256: ba5331194d3a891aa12ff1b64814efaf99802da2519e7bb86ba00ec43f76894d
generated_at: 2026-12-14T11:32:27.323921+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/mail-recipient-budget.test.ts

## Purpose
Integration tests for the per-recipient mail budget, which caps how much mail one mailbox can receive per day. The budget protects the victim of a mail bomb, which a per-caller budget can't do. The tests cover every path that can send mail to a third party. Two are routes whose body names the address (signup, reset). Three are services where the server picks the recipient (verification resend, pending-email resend, email change). The budget key is the canonical mailbox, so the cases send `+tag`, casing and Gmail-dot variants of one inbox.

## Key elements
- `refusals()`: reads the `rate_limit_refusals_total` metric value for the `mail-recipient` budget label, or 0 if absent.
- `withBudget(limit, body)`: runs `body` with the `NODE_MAIL_RECIPIENT_RATE_LIMIT_MAX` environment override set to `limit`.
- `routeBehindLimiter()`: imports `mailRecipientLimiter` from `@modules/account/mail-budget` inside `jest.isolateModulesAsync`, so each test gets a fresh limiter store. It mounts the limiter on an Express `POST /mail` route that returns 200 when the request gets through.
- `post(app, body)`: sends a request through supertest and returns the status code.
- `describe('the route door …')`:
  - 429 once a mailbox has spent its budget.
  - `+tag` and case variants count as one inbox.
  - Gmail dots collapse to one inbox, but not for other providers.
  - A refusal includes `Retry-After`, a `RATE_LIMITED` error whose details are `{policy, retryAfter}`, and a `RateLimit` header of the form `"mail-recipient";r=0;t=<retry-after>`. It sends no `ratelimit-policy` header, and another mailbox is unaffected.
  - An allowed request carries no `RateLimit` header.
  - A body with no usable address (`{}` or a non-string `email`) passes through to validation.
- `describe('the service doors …')`:
  - `requestEmailVerificationFor` is charged to the account's own mailbox. Its refusal has status 429 and the same error body as the route.
  - A service-side refusal increments the refusals metric.
  - `resendPendingEmailVerificationFor` is charged to the pending mailbox.
  - `requestEmailChange` to a spent mailbox returns 429 and leaves `pendingEmail` unset.
  - Changing to the current or already-pending address returns 409, not 429.

## Relationships
- `src/modules/account/mail-budget.ts`: provides `mailRecipientLimiter`, the limiter under test.
- `src/modules/account/services/index.ts`: provides `accountService`, whose three mail-sending methods are exercised.
- `src/infrastructure/observability/metrics-rate-limit.ts`: provides `rateLimitRefusalsTotal`, read to confirm refusals are counted.
- `src/modules/users/tests/factories.ts`: provides `createUser` and `userRepository`. `userRepository` is used to look up the stored user and check that nothing was saved after a refused change.
- `src/modules/users/repository.ts`: the repository module behind `userRepository`.
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module level to prepare the test database.
- `tests/support/environment.ts`: `withEnvironmentOverrides` supplies the budget limit.
- `tests/support/callers.ts`: `testCallerContext` is the caller passed to service calls.
- `tests/support/response.ts`: `asReject` narrows service results to rejections so status and errors can be asserted.

## Notes
- The limiter's store lives in module state, so route tests re-import the module in isolation. Service tests rely on `withBudget` and distinct mailboxes.
- Distinct users are created with different `+tag` addresses that share one canonical mailbox. This is how the service-door tests exercise a shared budget.
- Email-change tests create users with `verifiedAt` set.
