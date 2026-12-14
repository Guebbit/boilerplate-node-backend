---
source: tests/integration/language-neutral-routes.test.ts
source_sha256: 0ea134fcf7f6772f66fd963330143d07cc871b778d45e048b508fec472f582e3
context_sha256: cd924f3530c027546148f8f23223933d487a7e997c3906959bf887b7b3d133eb
generated_at: 2026-12-14T08:38:47.367112+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/language-neutral-routes.test.ts

## Purpose
Integration test that keeps the `attachLocale` middleware and the route/module declarations in agreement about which GET routes are "language-neutral". A language-neutral read must return the same body for every caller and omit `Vary: Accept-Language` and `Content-Language`. The file guards against the two lists drifting apart, which would either split caches by an unused language or share an answer whose words differ.

## Key elements
- `LANGUAGE_NEUTRAL_READS` — `/config` plus whatever `resolveLanguageNeutralReads(enabledModules)` returns. It drives the parametrised tests.
- `describe('the registry and the routes agree')`
  - Checks that each enabled module's `languageNeutralReads` matches (sorted, JSON-compared) what `languageNeutralReads(mounts)` derives from its mounted routes.
  - Asserts `/config` is always on the list, as a canary for the loops.
  - Checks that `configRoutes.stack` has a layer with a `GET /config` route. This reads Express internals via `asStub`.
- `describe.each(LANGUAGE_NEUTRAL_READS)('GET %s')` — for each listed path, requests with `Accept-Language` `en` and `it`. It expects status 200, equal bodies, no `content-language` header, and no `accept-language` in `Vary`.
- `describe('a refusal on a language-neutral read')` — installs `/notes/{id}` as a language-neutral fixture with `setLanguageNeutralReads` in `beforeEach` and resets it to `[]` in `afterEach`. An admin-authorised GET of a nonexistent note in Italian must return 404 with `Content-Language: it`, `Vary` containing `accept-language`, and `Cache-Control: no-store`.

## Relationships
- `src/infrastructure/http/middlewares/locale.ts` — provides `setLanguageNeutralReads`, the setter for the list `attachLocale` consults.
- `src/kernel/registry.ts` — provides `resolveLanguageNeutralReads`, which aggregates the modules' declared lists.
- `src/modules.ts` — provides `enabledModules`, the modules under test.
- `src/app/config-routes.ts` — its `router` is inspected to confirm the `/config` GET route exists.
- `tests/support/cached-routes.ts` — `languageNeutralReads(mounts)` derives the list from the routes' own `languageNeutral` declarations.
- `tests/support/http.ts` — `api()` and `ADMIN_KEY` for requests against the real app.
- `tests/support/setup-test-db.ts` — `setupTestDb()` is called at module top level.
- `tests/support/stub.ts` — `asStub` for casting the router stack.

## Notes
- No module in this tier declares a language-neutral read, so the refusal test uses a fixture. It restores the list to empty afterwards, so the test assumes the default list is empty.
- The test uses the real app, routers and middleware chain, with no mocks.
- The Express layer shape is undocumented. The file points to `router-internals.test.ts` as the test that pins it.
