---
source: src/modules/account/tests/integration/reset-request-timing.test.ts
source_sha256: 4b4af5a590517c0db1694b52c879799dc52722a818822b3ba5b070be224676b4
context_sha256: 725787c56cd52d0b67ee393d64fa77be8355c06b14dfa66cdd6af98d85bf9f1e
generated_at: 2026-12-14T11:34:07.142028+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/reset-request-timing.test.ts

## Purpose
Integration test for `POST /account/password/reset`. It checks that the endpoint answers 204 immediately, regardless of how slow the user lookup behind it is. If the response waited for a token write and a mail enqueue that only a registered address triggers, response timing would reveal which addresses are registered. The test also checks that a failure behind the response is logged instead of swallowed.

## Key elements
- `mockOutbox`: array that collects the template name of every mail queued during a test.
- `jest.mock('@infrastructure/adapters/mailer', ...)`: keeps the real module but replaces `enqueueEmail` with a mock that pushes the template into `mockOutbox` and resolves.
- `setupTestDb()`: sets up the test database.
- `beforeEach`: sets `NODE_MAIL_TRANSPORT` to `outbox` and clears `mockOutbox`.
- `afterEach`: calls `jest.restoreAllMocks()`.
- Test 1, slow repository, known user: `accountUserService.findByEmail` is spied on and delayed 600 ms before delegating to the real lookup. The test expects a 204 while the delay has not yet elapsed (`released === false`). It then waits with `eventually` until an `account.reset-request` mail is in the outbox.
- Test 2, unknown address with a slow repository: `findByEmail` is delayed 600 ms and resolves `undefined`. The test expects a 204 before the delay elapses.
- Test 3, failing repository: `findByEmail` rejects with `database is gone` and `logger.error` is spied on. The test expects a 204 and, once the log call arrives, that `logger.error` was called with an object whose `message` is `'A password reset request failed.'`.

## Relationships
- `@tests/http` (`tests/support/http.ts`): provides `api()`, the HTTP client used to POST to the endpoint.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): provides the database lifecycle for the tests.
- `@tests/environment` (`tests/support/environment.ts`): provides `setEnvironment`, used to select the outbox mail transport.
- `@tests/eventually` (`tests/support/eventually.ts`): provides `eventually`, which polls for the asynchronous effects (mail queued, error logged) that happen after the response.
- `@modules/users/tests/factories`: provides `createUser`, which creates the registered user in test 1.
- `@modules/users/friends/account`: exports `accountUserService`, whose `findByEmail` is spied on and delayed or rejected.
- `@infrastructure/adapters/logger`: exports `logger`, whose `error` method is spied on to verify that failures are logged.

## Notes
- The checks are timing-based. The `released === false` assertions only prove the response did not wait for the 600 ms delay.
- The mailer mock only replaces `enqueueEmail`. The rest of the mailer module stays real.
- Because `findByEmail` is mocked at the service level, the tests cover the handler's detached post-response work rather than real database latency.
