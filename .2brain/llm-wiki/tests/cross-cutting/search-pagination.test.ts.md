---
source: tests/cross-cutting/search-pagination.test.ts
source_sha256: c60f935d1b57ec164ddbc626a522a6c57e90c0f1aba0d828cf14e1533e7b746e
context_sha256: a107ab019b14a1fc833714ff2c7dcffc0cf77af4313b4160174e8d073db954d1
generated_at: 2026-12-14T13:01:07.529452+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/search-pagination.test.ts

## Purpose
Unit tests for `normalizePagination`, the function that decides page defaults for every search. The file also documents a design split: `normalizePagination` owns defaults, while bounds (1–100 per `openapi.yaml`) are enforced at the HTTP edge by `@infrastructure/http/schemas`, which answers out-of-range requests with a 422.

## Key elements
- **`describe('normalizePagination')`** is the only suite. It covers these cases:
  - String `page` and `pageSize` values are coerced to numbers, and `skip` is derived (`page 3`, `pageSize 25` gives `skip 50`).
  - With no input, the result is `{ page: 1, pageSize: 10, skip: 0 }`.
  - Empty-string and `0` values are treated as absent, not as 0.
  - A page below 1 (e.g. `-5`) is floored to 1. This is a structural guard against a negative `skip`, not a policy.
  - A caller-supplied `pageSize` is not capped (`5000` stays `5000`).
  - The env page size (`NODE_SETTINGS_PAGINATION_PAGE_SIZE`) is the fallback when the caller gives no `pageSize`. `15` is used when the caller omits it, and an explicit caller value such as `50` wins over it.
  - An env page size of `5000` is bounded to `100`, because no request schema validates the env value.
  - A non-numeric env value makes `normalizePagination()` throw an error that mentions `NODE_SETTINGS_PAGINATION_PAGE_SIZE`.

## Relationships
- **`src/infrastructure/persistence/search.ts`** exports `normalizePagination`, the function under test.
- **`tests/support/environment.ts`** supplies `setEnvironment`, which the tests use to set or unset `NODE_SETTINGS_PAGINATION_PAGE_SIZE`. It is imported as `@tests/environment`.

## Notes
- The tests that expect the default of 10 explicitly unset the env variable first, so the result doesn't depend on ambient configuration.
- Uncapped caller values and a capped env value are intentional and asymmetric. Clamping caller input here would make the edge 422 unreachable.
- The comments say the boot gate rejects a bad env value, and a read that slips past it throws the same error. The test only covers the throw from `normalizePagination`.
- `@infrastructure/http/schemas` and `openapi.yaml` are mentioned only in comments as the enforcers of the page-size bounds. The tests do not import them.
