---
source: src/modules/account/tests/integration/wrong-typed-input.test.ts
source_sha256: dfd5b303bec6a7a8d24b0ec04a5e2a5ad522ae766b85ef85b047612baa2e6f77
context_sha256: a6a7af0b16cd49e3ef795a3f1a004e335a2959d0624998e1a89367993aac869b
generated_at: 2026-12-14T11:38:04.161335+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/wrong-typed-input.test.ts

## Purpose
Integration test asserting that `POST /account/email-change` answers HTTP 422, never 500, when the `email` field in the body has the wrong type. The module doc notes that the step-up guard runs before the body is read, so validation receives whatever the client sent.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `describe('POST /account/email-change with a wrong-typed email')`: the single suite.
- `it.each` table of bad `email` values: a number (`5`), an object (`{ address: 'a@example.com' }`), an array (`['a@example.com']`), a boolean (`true`) and `null`.
- Each case does the following:
  - It authenticates via `authenticateAs('user')` and takes the returned `bearer`.
  - It sends `POST /account/email-change` with the `Authorization` header set to that bearer and `{ email }` as the body.
  - It expects `response.status` to be `422`.

## Relationships
- `tests/support/http.ts`: provides `api()` (the request builder) and `authenticateAs()` (returns a `bearer` token). The test imports both through the `@tests/http` alias.
- `tests/support/setup-test-db.ts`: provides `setupTestDb()`, imported through the `@tests/setup-test-db` alias.
- `tests/support/api.ts`: a graph neighbor, but the file doesn't import it directly. Any link is indirect, probably through the http helpers.

## Notes
- The requests are authenticated as a plain `'user'`, so the step-up guard doesn't reject them. The test only checks the status code and doesn't inspect the error body.
- Only `email` is varied. The wrong-typed values are sent as JSON, so `null` and the non-string types reach validation unchanged.
