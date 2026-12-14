---
source: tests/unit/infrastructure/http/frontend-link.test.ts
source_sha256: 3a14ec281d033cb8098625d63e3436ca942f0bd4500aa8e99990e01782fcda27
context_sha256: 716dd70db652336cadba2113d62c9f6bad468914507495520a2e9c35e6367187
generated_at: 2026-12-14T09:03:54.559465+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/frontend-link.test.ts

## Purpose
Unit tests for `src/infrastructure/http/frontend-link.ts`, which turns a link template plus parameters into a URL into the paired frontend. The tests cover only what infrastructure owns: the origin, the locale segment, and placeholder substitution. Which link kinds exist, and their env vars and default templates, belong to the `account` and `orders` modules.

## Key elements
- `TOKEN` — fixed token string (`a1b2c3d4e5f6`) used to build links.
- `useEnvironment(overrides)` — calls `setEnvironment` and then `resetSupportedLocales()`, so env overrides don't hit a stale locale-list cache.
- `afterEach(resetSupportedLocales)` — clears the locale cache after every case.
- `frontendLink — placeholder substitution` — checks:
  - Named placeholders are filled and URL-encoded.
  - Several placeholders in one template are filled.
  - A template with no placeholders is left untouched.
  - Values such as `order 1/2` are encoded (`order%201%2F2`).
  - Unused params are ignored.
- `frontendLink — the locale segment` — checks:
  - The locale comes first, right after the origin.
  - A regional tag (`it-CH`) opens in its served base language (`/it/`).
  - An unserved locale (`kl`) goes to `NODE_FALLBACK_LOCALE`, not `NODE_DEFAULT_LOCALE`, instead of producing a 404 link.
- `frontendLink — a token in the fragment` — checks that a template with `#token={token}` puts the encoded token only in the URL hash. `search` stays empty and the path is unchanged.
- `frontendLink — the origin` — checks:
  - With `NODE_FRONTEND_URL` unset, the origin is `http://localhost:8080`.
  - When set, `NODE_FRONTEND_URL` is used (e.g. `https://app.example.com`).
- `ownLinkRows — a module checks the rows it reads` — checks:
  - `ownLinkRows('links', { notePublished: linkTemplate })` returns the declared row (`notes/published/{id}`).
  - Asking for an undeclared row (`nobodyOwnsThis`) throws an error naming that row.

## Relationships
- Tests `frontendLink`, `linkTemplate` and `ownLinkRows` from `src/infrastructure/http/frontend-link.ts`.
- Imports `resetSupportedLocales` from `src/infrastructure/i18n` (`index.ts`). This resets the supported-locales cache that the locale tests depend on (`NODE_SUPPORTED_LOCALES`, `NODE_DEFAULT_LOCALE`, `NODE_FALLBACK_LOCALE`). `catalog.ts` is a graph neighbor, but the test never references it directly.
- Imports `setEnvironment` from `@tests/environment` (`tests/support/environment.ts`) to override env vars per case.
- The `ownLinkRows` tests read rows such as `notePublished` from the `links` section. These likely come from `src/infrastructure/config/shared-rules/frontend-links.ts`, which the test does not import directly.

## Notes
- The default tests expect `http://localhost:8080` as the origin, so they assume `NODE_FRONTEND_URL` is not set in the test environment.
- Environment overrides are reverted automatically after each case, but the locale cache is not. That is why `afterEach(resetSupportedLocales)` and `useEnvironment` both exist.
- Tokens go in the URL fragment so that a server doesn't see them in the path or query.
