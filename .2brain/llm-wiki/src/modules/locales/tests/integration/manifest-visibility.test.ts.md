---
source: src/modules/locales/tests/integration/manifest-visibility.test.ts
source_sha256: 96cf8ed3102288dfb327dd999ab6a5272a363cd376aa9500bb7824abeb7a26fb
context_sha256: 0d90db2e1fbe08cef74eb6326290ec09fb74a6e0444628f518dfc445735a1852
generated_at: 2026-12-14T11:56:18.571488+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/tests/integration/manifest-visibility.test.ts

## Purpose
Integration test that checks how `GET /locales` reports a language that has a deployed dictionary file but is switched off in the database. Such a language is always among the supported ones, and the scoped read that drops a switched-off row wasn't enough. The file-backed language came back as `active: true`. The test pins the fixed behavior: every caller sees it as `active: false`, so a client that bundles the language itself can stop offering it. The module doc also notes that a sitemap, on a tier that has one, lists only active languages and so leaves it out.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `manifestTags(bearer?)`: helper that calls `GET /locales`, optionally with an `Authorization` header. It asserts a 200 status and returns `[tag, active]` pairs from `response.body.locales`.
- Test: lists `it` as `['it', false]` for both an anonymous visitor and an admin. It also checks that `['en', true]` is present for the visitor.
- Test: after an admin calls `POST /locales/it/activate` (expects 200), a visitor sees `['it', true]`.
- Test: with no row for `it` at all, the manifest still lists `['it', true]` because the language is file-backed.

## Relationships
- `../factories` (`src/modules/locales/tests/factories.ts`): `givenLocale('it', { active: false })` creates the switched-off locale row.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): `setupTestDb` sets up the DB for the suite.
- `@tests/http` (`tests/support/http.ts`): provides `api()` (the request client) and `authenticateAs('admin')`, which returns a `bearer` header value.
- `tests/support/api.ts` is a graph neighbor, but this file does not import it directly. The imports come through `@tests/http`.

## Notes
- The tests use the `it` locale (the one with a deployed dictionary file), and `en` is expected to be active by default.
- The third test relies on there being no `it` row. It does not call `givenLocale`.
