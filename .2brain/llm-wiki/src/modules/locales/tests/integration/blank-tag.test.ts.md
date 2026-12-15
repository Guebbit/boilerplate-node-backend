---
source: src/modules/locales/tests/integration/blank-tag.test.ts
source_sha256: e432125c0282f68cb208d00804d87552f5b644dfe1f3bea7a199a124b60ca656
context_sha256: a6a7af0b16cd49e3ef795a3f1a004e335a2959d0624998e1a89367993aac869b
generated_at: 2026-12-14T11:55:41.694044+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/tests/integration/blank-tag.test.ts

## Purpose
Integration test that guards against a hang on a blank `{locale}` path parameter. A `PATCH /locales/%20` (whitespace-only, which trims to `''`) must return the ordinary 404, because the normalized tag is an id that matches no language.

## Key elements
- `setupTestDb()` — called at module level to prepare the test database for the suite.
- `describe('PATCH /locales/{locale} with a blank tag')` — the single suite.
- `it('answers 404 to PATCH')` — authenticates as `admin`, sends `PATCH /locales/%20` with the bearer token and body `{ name: 'Blank' }`, and asserts status `404`. It has a 15-second timeout.

## Relationships
- `tests/support/setup-test-db.ts` — supplies `setupTestDb`, imported via the `@tests/setup-test-db` alias.
- `tests/support/http.ts` — supplies `api()` (the request client) and `authenticateAs()` (returns a `bearer` token), imported via the `@tests/http` alias.
- `tests/support/api.ts` — a graph neighbor, but this file doesn't import it directly.

## Notes
- The test asserts only that the request gets a 404 response rather than hanging. The 15 s timeout bounds a hang.
- The `%20` is URL-encoded in the path on purpose, so the server receives a blank tag.
