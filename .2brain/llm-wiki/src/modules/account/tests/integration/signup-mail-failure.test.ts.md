---
source: src/modules/account/tests/integration/signup-mail-failure.test.ts
source_sha256: 64361123c40355b9859111d6276574c017360730c0b2120832c66a9e58a4b62b
context_sha256: fff08f8f60666fde90b4a0213f170aaf9befa29db3e948c709c9494939e4b406
generated_at: 2026-12-14T11:36:43.403971+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/signup-mail-failure.test.ts

## Purpose
Integration test that checks signup still succeeds (HTTP 201) when the verification email can't be queued, and that the failure is logged with enough detail to identify the affected account. The log is the only place the failure is reported, so it must name the user.

## Key elements
- `setupTestDb()` – sets up the test database for the suite.
- `afterEach(() => jest.restoreAllMocks())` – undoes the spies after each test.
- `lostMailLines(spy)` – helper that pulls the first argument of each `logger.error` call and keeps only object payloads whose `message` is `'Signup verification email could not be queued.'`.
- Single test, `POST /account/signup when the verification mail cannot be queued`:
  - Mocks `accountService.sendVerificationEmail` to reject with `Error('token store down')`.
  - Spies on `logger.error` with a no-op implementation.
  - Posts a valid signup body to `/account/signup` for `mailless@example.com`.
  - Waits with `eventually` until the lost-mail line appears.
  - Asserts status 201, and that exactly one matching log line exists, equal to `{ message, userId: <created user's id>, error: queueFailure }`.

## Relationships
- `@tests/http` (`tests/support/http.ts`): provides `api()`, the HTTP client used for the signup request.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb`.
- `tests/support/eventually.ts`: supplies `eventually`, which polls for the asynchronous log line.
- `src/infrastructure/adapters/logger.ts`: the `logger` it exports is spied on (its `error` method) to capture the failure report.
- `src/modules/account/services/index.ts`: the `accountService` it exports is spied on, with `sendVerificationEmail` mocked to reject.
- `src/modules/users/tests/factories.ts`: supplies `PLAIN_PASSWORD` and `userRepository`.
- `userRepository` (from the factories file) looks up the created user by email to get the expected `userId`. `src/modules/users/repository.ts` is the repository layer behind it.
- `tests/support/api.ts` is a neighbor in the graph. The file imports `api` via the `@tests/http` alias.

## Notes
- The mail send is fire-and-forget, so the test waits with `eventually` before asserting.
- Other `logger.error` calls, such as rate-limit set-up warnings, hit the same spy. The assertions therefore filter by message rather than counting all calls.
- The final check uses `toStrictEqual` on the filtered lines, so any extra or missing field in the log payload fails the test.
