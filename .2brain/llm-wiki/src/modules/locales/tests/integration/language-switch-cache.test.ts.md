---
source: src/modules/locales/tests/integration/language-switch-cache.test.ts
source_sha256: c19593f606aa0207ccb84a3b1aff63ae276a20f895fb998ceff57917a5551d5e
context_sha256: a6a7af0b16cd49e3ef795a3f1a004e335a2959d0624998e1a89367993aac869b
generated_at: 2026-12-14T11:55:49.585848+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/tests/integration/language-switch-cache.test.ts

## Purpose
Integration test verifying that deactivating or reactivating a language propagates to the cached responses an anonymous reader would see next: the language manifest (`GET /locales`) and the language's dictionary (`GET /locales/:tag/messages`). It asserts that the cached response itself disappears (via the `Cache-Status` header), not merely that an invalidation function was called.

## Key elements
- **`jest.mock('@infrastructure/adapters/cache', ...)`**: replaces the cache adapter with an in-memory double that mimics Redis's two families: a `responses` Map (key → value) and a `tagged` Map (tag → set of keys). It follows the shape used in `locale-cache-invalidation.test.ts`.
  - `getCacheValue` and `setCacheValue` read and write the `responses` Map. `setCacheValue` skips caching when `ttlSeconds <= 0`, as the real adapter does. It registers the key under each given tag.
  - `invalidateCacheTags` deletes all keys under the given tags and resolves `{ deleted, reachable: true }`.
  - `invalidateCacheTagsLogged` is redeclared against the same double.
- **`cacheOf(response)`**: reads the `cache-status` header and returns `'MISS'` if it contains `fwd=miss`, otherwise `'HIT'` (RFC 9211).
- **Single test** (`drops a switched-off language ... and brings it back on`):
  1. As admin, creates locale `pt` and adds the entry `cart.title` = "Carrinho" under app `demo-fe`.
  2. Warms both reads and asserts the second request for each is a `HIT`.
  3. Calls `POST /locales/pt/deactivate`. The dictionary then returns a `MISS` with a 404, and `pt` is gone from the manifest.
  4. Calls `POST /locales/pt/activate`. The dictionary then returns a `MISS` with `messages` equal to `{ cart: { title: 'Carrinho' } }`, and `pt` is back in the manifest.

## Relationships
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module level to prepare the test database.
- `tests/support/http.ts`: provides `api()` for HTTP requests and `authenticateAs('admin')` for the bearer token used on write calls.
- `tests/support/api.ts`: not imported directly by this file.

## Notes
- The `jest.mock` factory must replace `invalidateCacheTagsLogged` explicitly. The real one calls `invalidateCacheTags` through its own module-local binding, captured by `jest.requireActual`, so overriding only the `invalidateCacheTags` export does not reach it. Without the override, writes would run against the real, unreachable Redis.
- The test asserts a `HIT` before each state change, so a later `MISS` is meaningful.
- The `cart.title` entry creation is not followed by `.expect(...)`, so its status is not checked.
- The `tags()` helper reads `GET /locales` and returns the tags from `response.body.locales`. That request is itself subject to caching.
