---
source: tests/contract/system-account.test.ts
source_sha256: c08a38a465668a7bba3137da016c1fce9a13a7c4e9f994801f65cebd039066eb
context_sha256: 9b402de1c039e647f20747f3a8db7445b6e3cb5632806c74abcde2699532ad79
generated_at: 2026-12-14T12:51:27.660173+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/system-account.test.ts

## Purpose
Contract test that checks the 422 error envelope on an unauthenticated route. It was split out of `system.test.ts` because `POST /account/login` is an open route that validates a body, and the notes module has no such route. The case therefore needs the `account` module (declared by the `// requires-module: account` header).

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `describe('error envelopes')` with one test, `matches the 422 contract for an invalid payload`. It sends `POST /account/login` with `{ email: 'not-an-email' }` through `api()` and asserts that `response.status` is `422`.
- Side-effect import `@tests/contract`, which is imported for its effects and not used directly.

## Relationships
- `tests/support/contract.ts` (`@tests/contract`): imported only for side effects. The test itself asserts only the status code.
- `tests/support/setup-test-db.ts` (`@tests/setup-test-db`): provides `setupTestDb`.
- `tests/support/http.ts` (`@tests/http`): provides `api`, the HTTP client used to make the request.
- `tests/support/api.ts`: a graph neighbor, but this file does not import it directly.

## Notes
- The `// requires-module: account` comment on the first line marks the test as dependent on the account module being present.
- The test checks only the status code (422). Any envelope-shape checking would have to come from the `@tests/contract` import, which this file doesn't show.
