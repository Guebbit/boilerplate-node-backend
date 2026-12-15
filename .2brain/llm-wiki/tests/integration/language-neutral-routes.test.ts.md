---
source: tests/integration/language-neutral-routes.test.ts
source_sha256: 4bba4f1259b62a16669867acb95fb7bcf499869c4b78ffb606c9e94dbb283e8f
context_sha256: 1cd73b25d4a3ca464f4601497e7675a87f98295bd0d21deb9794fc4cb6e131b6
generated_at: 2026-12-14T13:12:06.027918+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/language-neutral-routes.test.ts

## Purpose
Integration test that checks language-neutral read routes behave the same for every caller. These routes return one body, carry no `Vary: Accept-Language` header and share one cache entry across languages. The test also checks that the list `attachLocale` uses to skip those headers matches the routes that declare `languageNeutral`. Without that match, a route could split its cache by a language its body never uses, or share an answer whose words differ.

## Key elements
- **`jest.mock('@infrastructure/adapters/cache')`**: replaces the cache adapter with an in-memory `Map`. It keeps the one-key-per-response contract (entries are stored only when `ttlSeconds > 0`). It also adds a test-only `clearResponses()`.
- **`LANGUAGE_NEUTRAL_READS`**: `/config` plus `resolveLanguageNeutralReads(enabledModules)`. This is the list `attachLocale` treats as language-neutral.
- **`asked(template)`**: maps a route template to a concrete request path and the language the response labels itself with. `/messages` maps to `pt` and `/dictionary` maps to `it`. Other templates get `{locale}` replaced with `it` and have no label.
- **`HIT`**: a regex matching a `; hit; ttl=N` cache-status.
- **"the registry and the routes agree"**:
  - Each enabled module's `languageNeutralReads` must equal the routes its `mounts` declare as `languageNeutral`. A canary assertion requires more than one entry in the list.
  - `/config` must be a GET route on the app's own `configRoutes` router.
- **`GET %s`** (for each route): `en` and `it` requests return the same body with status 200. Both responses carry the route's own `content-language` (the language the route names, or none), and neither has `Vary: Accept-Language`.
- **`GET %s through the cache`** (every route except `/config`): the first request is a `fwd=miss`. The second, in another language, is a hit.
- **Refusal case**: `GET /locales/zz/dictionary` with `Accept-Language: it` returns 404. It is labelled `Content-Language: it`, has `Vary: Accept-Language` and has `Cache-Control: no-store`.

## Relationships
- `@infrastructure/adapters/cache` (`src/infrastructure/adapters/cache.ts`): partially mocked. The real exports are spread in, with `getCacheValue` and `setCacheValue` replaced and `clearResponses` added.
- `src/modules.ts`: provides `enabledModules` (`name`, `mounts`, `languageNeutralReads`).
- `src/kernel/registry.ts`: provides `resolveLanguageNeutralReads`.
- `src/app/config-routes.ts`: its `router` export is inspected for the `/config` GET layer.
- `tests/support/cached-routes.ts`: `languageNeutralReads(mounts)` derives the declared language-neutral routes from a module's mounts.
- `tests/support/http.ts`: `api()` makes the HTTP requests against the real app.
- `tests/support/setup-test-db.ts`: `setupTestDb()` prepares the test database.
- `tests/support/stub.ts`: `asStub` casts the router stack and the cache module.
- `src/modules/locales/tests/factories.ts`: `givenLocale('pt')` seeds the `pt` locale before each case.
- `src/kernel/ability.ts` and `tests/support/api.ts` are graph neighbors, but this file does not use them directly.

## Notes
- Only the cache adapter is faked. The app, routers and middleware chain are real. Without Redis every request would miss, which is why the double exists.
- The comments name two sibling tests: `locale-cache-invalidation.test.ts`, which uses the same cache double, and `router-internals.test.ts`, which pins the undocumented Express layer shape (`route.path` and `route.methods`) read here.
- `/config` is excluded from the cache suite because it answers from the process, not Redis.
- The module-level `jest.mock` call comes before the imports. `clearResponses` exists only on the mock and is reached through `asStub`.
