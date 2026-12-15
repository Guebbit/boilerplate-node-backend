---
source: src/modules/account/tests/integration/delete-account.test.ts
source_sha256: 654d6a3570143788e774cf0424e8cba344d493d2f784357f3ee4136f8027f71a
context_sha256: eaf037dbb85cfed282a0e5f6b08efa2ee0e5c7fa2da1926d4cd99abf8582af3b
generated_at: 2026-12-14T11:29:44.959082+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/delete-account.test.ts

## Purpose
HTTP-level integration tests for account self-deletion with a grace period: `DELETE /account` locks the account immediately and answers 202, and `POST /account/restore` spends the mailed link within the grace window. The tests assert the status codes callers actually receive. Audit/analytics rows, mail copy and the purge itself are covered by other suites.

## Key elements
- `mockOutbox`: array that collects every queued mail (`template`, `data`). It has the `mock*` prefix so `jest.mock` can close over it despite hoisting.
- `jest.mock('@infrastructure/adapters/mailer')`: keeps the real module but replaces `enqueueEmail` with a stub that pushes into `mockOutbox`.
- `setupTestDb()` and a `beforeEach` that empties `mockOutbox`.
- `authenticate(email?)`: creates a verified user, logs in through `/account/login`, and returns `{ user, bearer, cookie }`. The cookie is the `__Host-session` refresh cookie.
- `mailedRestoreToken()`: finds the `account.deletion-scheduled` mail and reads the `token` from the URL hash fragment of `linkUrl`.
- `scheduled(email?)`: authenticates, calls `DELETE /account`, and returns the user plus the mailed restore token.
- `describe('DELETE /account')` checks that:
  - it returns 202 with `requestedAt` and `purgeAt`. `purgeAt` must equal `deletionPurgeAt(requestedAt)`. The stored user has `deletedBy: 'owner'`, and one `account.deletion-scheduled` mail is queued.
  - it clears the session cookie and ends all sessions. The bearer and refresh calls then return 401. A later login returns `deletionPending: true` and sets no session cookie.
  - it purges pending tokens such as a password reset but keeps `ACCOUNT_RESTORE_TOKEN_TYPE`.
  - a session past the `critical` window gets 401 `REAUTH_REQUIRED`. Nothing is mailed and nothing is locked.
- `describe('POST /account/restore')` checks that:
  - a valid token returns 204, sets no cookie, clears `deletedAt` and `purgeAt`, and queues an `account.restored` mail. The user can then log in with a 200.
  - reusing the link returns 422.
  - an unknown token and an expired token both return 422 with identical bodies once `withoutInstance` strips the instance.
  - an account whose `purgeAt` has passed stays locked (422, `deletedBy` still `'owner'`) even with a live link.

## Relationships
- `@modules/account/config` (`../../config`): supplies `deletionPurgeAt`, which the tests use to compute the expected purge date.
- `@modules/account/services`: supplies `ACCOUNT_RESTORE_TOKEN_TYPE`, used to check which tokens remain and to plant an expired restore token.
- `../factories` (account tests): `plantToken` inserts tokens, and `tokenTypesOf` lists a user's token types.
- `@modules/users/tests/factories`: supplies `createUser`, `PLAIN_PASSWORD` and `userRepository`, which is used to read stored state and to force `purgeAt` into the past through `updateMany`.
- `@tests/http` (`tests/support/http.ts`): supplies `api()`, the HTTP client, and `staleBearerFor`, which makes a bearer past the critical freshness window.
- `@tests/cookies`: supplies `cookieHeader` and `setCookie` for the session cookie.
- `@tests/problem`: supplies `withoutInstance`, which normalizes problem bodies for comparison.
- `@tests/setup-test-db`: sets up the test database.
- `@infrastructure/adapters/mailer`: the only mocked collaborator.

## Notes
- Only the mail queue is mocked. Everything else runs against the real app and database.
- The `jest.useRealTimers()` in `afterEach` of the stale-session block is a safeguard. Nothing in the visible tests enables fake timers.
- Restore tokens travel in the URL hash fragment, not the query string.
