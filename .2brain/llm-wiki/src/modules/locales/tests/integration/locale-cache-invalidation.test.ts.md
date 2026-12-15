---
source: src/modules/locales/tests/integration/locale-cache-invalidation.test.ts
source_sha256: ef7a1a08896898e227d4322eec564e72da2fe50fa7274c1dd02b3d1f69bb2b93
context_sha256: 6371cfce6a5cdee6a558d6a92acfcbfa80a2ebf59d4a0e2f2c080e887e735baa
generated_at: 2026-12-14T11:56:07.144081+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/tests/integration/locale-cache-invalidation.test.ts

## Purpose
End-to-end integration test that an admin write in the locales module reaches the next anonymous reader. The public dictionary and manifest are cached for an hour. The cache tag a read stores under and the tag a write clears are declared separately, and nothing type-checks them against each other. This test fails if they drift apart. It asserts that the cached response disappears, not merely that an invalidate function was called.

## Key elements
- **`jest.mock('@infrastructure/adapters/cache', …)`**: Replaces the cache adapter with an in-memory double. It keeps the Redis adapter's two families: a `Map` of responses by key and a `Map` of tag to key set.
  - `getCacheValue` returns the stored string, or `undefined`.
  - `setCacheValue` ignores a non-positive TTL, stores the value, and registers the key under each tag.
  - `invalidateCacheTags` deletes every key under the given tags and resolves `{ deleted, reachable: true }`.
  - `invalidateCacheTagsLogged` is redeclared against the same double (see Notes).
- **`givenPublishedLanguage(bearer)`**: Helper that creates language `pt` via `POST /locales`. It then adds the entry `cart.title = Carrinho` under app `demo-fe`.
- **`cacheStatusOf(path)`**: Helper that does an anonymous GET and returns the `cache-status` header.
- **Test groups**:
  - *An admin write invalidates the cached public dictionary*:
    - Reads `pt` messages: miss, then hit.
    - Edits the entry. The next read is a miss with the new value.
    - Separately, creating a language clears the cached `/locales` manifest.
  - *An edit clears only its own language*:
    - Editing `pt` leaves the cached `es` dictionary and `es` row as hits.
    - It clears `/locales/pt` and `/locales`.
    - A path spelled `/locales/PT/messages` is filed under the same language and is invalidated by a `pt` write.
  - *The cached dictionary is per app*: With a second app `kiosk`, a warm `?app=demo-fe` read does not satisfy `?app=kiosk`.
  - *A body on a GET never reaches the cache key*: An anonymous GET with `?app=demo-fe` and a body naming `kiosk` still returns the `demo-fe` dictionary. It must not poison the `kiosk` key.

## Relationships
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): `setupTestDb()` is called at module level to provision the database for the real app.
- `@tests/http` (`tests/support/http.ts`): provides `api()`, the HTTP client against the real app, and `authenticateAs('admin')`, which returns the bearer token.
- `@tests/environment` (`tests/support/environment.ts`): `setEnvironment({ NODE_LOCALE_APPS_EXTRA: 'kiosk=Kiosk' })` registers the second frontend app for the per-app tests.
- `tests/support/api.ts` is a graph neighbor, but this file imports nothing from it directly. Only the three modules above are imported.

## Notes
- The cache is mocked because the real adapter's `getCacheValue` resolves `undefined` on any failure. With no Redis, every request would miss, and the tests would pass while proving nothing.
- The real `invalidateCacheTagsLogged` calls `invalidateCacheTags` through a module-local binding that `jest.requireActual` captured before the factory ran. Overriding the export alone would not reach it, so the mock redeclares it.
- Hits are asserted explicitly (`; hit; ttl=\d+`) before the invalidating write. Without a proven hit, a later miss would prove nothing.
- Misses are detected with `fwd=miss` in the `Cache-Status` header.
- Everything except the cache adapter runs for real, including the cache middleware's TTL clamp and stored envelope. In development the TTL is clamped to thirty seconds, and the clamp decides whether anything is cached outside production.
