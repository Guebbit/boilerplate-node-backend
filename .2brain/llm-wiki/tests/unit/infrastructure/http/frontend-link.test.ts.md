---
source: tests/unit/infrastructure/http/frontend-link.test.ts
source_sha256: 7be1d6aef019bd50a429677b435f5edb6340556703415aa2a1a634abc53c9b5d
context_sha256: 716dd70db652336cadba2113d62c9f6bad468914507495520a2e9c35e6367187
generated_at: 2026-12-14T13:46:18.959737+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/frontend-link.test.ts

## Purpose
Unit tests for `src/infrastructure/http/frontend-link.ts`, which turns a link template plus parameters into a URL in the paired frontend. The tests cover only what infrastructure owns: the origin, the locale segment, and placeholder substitution. The `account` and `orders` modules own which link kinds exist, their env vars, and their default templates.

## Key elements
- `TOKEN`: fixed token string (`a1b2c3d4e5f6`) used to build links.
- `useEnvironment(overrides)`: calls `setEnvironment` and then `resetSupportedLocales()`, so the cached locale list doesn't carry over.
- `afterEach(resetSupportedLocales)`: environment overrides are cleared automatically after each case, but the locale-list cache is not, so this resets it.
- `describe('frontendLink — placeholder substitution')`: checks these cases.
  - A named placeholder is filled and URL-encoded.
  - Several placeholders in one template are all filled.
  - A template with no placeholders is left untouched.
  - A value such as `order 1/2` is encoded to `order%201%2F2`.
  - Params the template doesn't use are ignored.
- `describe('frontendLink — the locale segment')`: checks these cases.
  - The locale comes first, right after the origin.
  - A regional tag such as `it-CH` becomes its served base language (`/it/`) when the locale is in `NODE_SUPPORTED_LOCALES`.
  - An unserved locale (`kl`) goes to `NODE_FALLBACK_LOCALE`, not `NODE_DEFAULT_LOCALE`, so the link doesn't 404.
- `describe('frontendLink — a token in the fragment')`: the encoded token stays in the `#hash` and out of the path and query (`search` is empty).
- `describe('frontendLink — the origin')`: with `NODE_FRONTEND_URL` unset, the origin is `http://localhost:8080`. When it is set, the value is used, for example `https://app.example.com`.
- `describe('ownLinkRows — a module checks the rows it reads')`: checks these cases.
  - `ownLinkRows('links', { verify: linkTemplate })` returns the declared templates (`verify-email/confirm#token={token}`, `notes/published/{id}`).
  - Asking for a row nobody declares (`nobodyOwnsThis` under `staffPages`) throws an error naming that row.

## Relationships
- Tests `frontendLink`, `linkTemplate` and `ownLinkRows` from `src/infrastructure/http/frontend-link.ts`.
- The `ownLinkRows` tests read the shared link rows, whose templates probably come from `src/infrastructure/config/shared-rules/frontend-links.ts`. The test does not import that file directly.
- Uses `resetSupportedLocales` from `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`) to clear the supported-locales cache. The locale tests depend on that locale logic, which the catalog presumably backs.
- Uses `setEnvironment` from `tests/support/environment.ts` (imported as `@tests/environment`) to override env vars such as `NODE_FRONTEND_URL`, `NODE_SUPPORTED_LOCALES`, `NODE_DEFAULT_LOCALE` and `NODE_FALLBACK_LOCALE`.

## Notes
- Tests that change locale-related env vars must go through `useEnvironment`, not `setEnvironment` directly. Otherwise a stale locale-list cache can leak between cases.
- The expected default origin (`http://localhost:8080`) is the frontend's local dev origin, so the origin tests only pass if `NODE_FRONTEND_URL` is unset or overridden.
