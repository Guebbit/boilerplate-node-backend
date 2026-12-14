---
source: tests/cross-cutting/search-pagination.test.ts
source_sha256: c60f935d1b57ec164ddbc626a522a6c57e90c0f1aba0d828cf14e1533e7b746e
context_sha256: a107ab019b14a1fc833714ff2c7dcffc0cf77af4313b4160174e8d073db954d1
generated_at: 2026-12-14T08:32:46.856998+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/search-pagination.test.ts

## Purpose
Jest tests for `normalizePagination`, the function that decides page defaults for every search. The file also records a design split. `normalizePagination` owns DEFAULTS. It does not own BOUNDS: the request schemas enforce the OpenAPI range (`minimum: 1` / `maximum: 100`) and answer out-of-range requests with a 422.

## Key elements
- `describe('normalizePagination')` contains the whole suite. It covers these behaviors:
  - **Coercion and skip:** string `page` and `pageSize` become numbers, and `skip` is derived (`page 3, pageSize 25` gives `skip 50`).
  - **Defaults:** with no input the result is `{ page: 1, pageSize: 10, skip: 0 }`.
  - **Empty and zero values:** `''` and `0` are treated as absent, not as 0.
  - **Page floor:** a page below 1 (e.g. `-5`) is floored to 1. This is a structural guard against a negative `skip`, not a policy.
  - **No cap on caller page size:** `pageSize: 5000` stays 5000, so the schema's 422 remains reachable.
  - **Env fallback:** when the caller gives no page size, `NODE_SETTINGS_PAGINATION_PAGE_SIZE` is used (`'15'` gives 15). An explicit page size (`50`) wins over it.
  - **Env bound:** an env page size of `'5000'` is bounded to 100. No request schema validates this value.
  - **Env validation:** a non-numeric env value makes `normalizePagination()` throw an error matching `/NODE_SETTINGS_PAGINATION_PAGE_SIZE/`.
- `setEnvironment({ NODE_SETTINGS_PAGINATION_PAGE_SIZE: ... })` sets or unsets the env var for a test. Passing `undefined` unsets it.

## Relationships
- Imports `normalizePagination` from `src/infrastructure/persistence/search.ts` (the unit under test, via the `@infrastructure/persistence/search` alias).
- Imports `setEnvironment` from `tests/support/environment.ts` (via the `@tests/environment` alias) to control the page-size env var.

## Notes
- Tests that rely on the default page size call `setEnvironment` with `undefined` first, so a leftover env value can't change the expected `10`.
- The "bounded env size" and "does not cap caller size" tests are deliberately different. The env value never passes through a schema, so it keeps its own bound. The caller value is left to the schema.
- The comments say bounds are enforced by `@infrastructure/http/schemas` and declared in `openapi.yaml`. The file does not import or test either.
- The comments say a bad env value is also refused by a boot gate. The file only tests the throw from `normalizePagination`.
