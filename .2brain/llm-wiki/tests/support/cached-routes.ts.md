---
source: tests/support/cached-routes.ts
source_sha256: 2e308feff42fd0f06e468e6e66027458aaaabeaa1fc8dd7de9f87b6e57ae65ec
context_sha256: a8e39c0fb0622875b35cab278f0619a3a421ef01d528a3ac9cf0dee428367540
generated_at: 2026-12-14T13:23:23.073455+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/cached-routes.ts

## Purpose
Test helper that reads a module's real Express routers back and reports which GET routes are mounted behind the cache middlewares (`privateNoCache`, `publicNoCache`, `setCache`), expressed as OpenAPI paths. It inspects live routers, so it needs the app's modules loaded. For that reason it belongs to tests and not to the contract bundler, which would have to boot the app before the files the app imports exist.

## Key elements
- `cachedReadPolicies(mounts)`: takes a module's `RouteMount[]` and returns sorted `[OpenAPI path, x-cache value]` pairs for every GET route that declares a cache policy.
- `languageNeutralReads(mounts)`: takes a module's `RouteMount[]` and returns the sorted OpenAPI paths of GET routes whose `setCache` handler has `languageNeutral === true`. This is the list the module's own `languageNeutralReads` (collected for `attachLocale`) must match.
- `policyOf(handle)` (internal): maps a handler to its `x-cache` value.
  - `privateNoCache` maps to `private-no-cache`.
  - `publicNoCache` maps to `revalidate`.
  - A `setCache` closure maps to its own `cachePolicy`.
  - Anything else maps to `undefined`.
- `isSetCache(handle)` (internal): detects the `setCache` closure by `handle.name === 'setCacheMiddleware'`.
- `toOpenApiPath(basePath, routePath)` (internal): joins the two paths, converts `:id` to `{id}`, and strips a trailing slash. A path of length 1 is left alone.
- `Layer` (internal interface): the minimal shape of an Express router layer that the walk reads. Layers without `route` are skipped.

## Relationships
- `src/infrastructure/http/middlewares/cache.ts`: supplies `privateNoCache` and `publicNoCache`, which are matched by identity. It also supplies `setCache`, which is matched by the closure name `setCacheMiddleware` and by the `cachePolicy` and `languageNeutral` properties on that closure.
- `src/kernel/registry.ts`: provides the `RouteMount` type (`basePath`, `routes`) that both exported functions take.
- `tests/cross-cutting/cache-policy-declared.test.ts` and `tests/integration/language-neutral-routes.test.ts`: the tests that use these helpers. By their names and the helpers' purposes they check declared cache policies and language-neutral routes. The imports are not visible in this file.

## Notes
- The walk reads undocumented Express router internals (`routes.stack`, `layer.route`). The `Layer` comment says these are pinned by `router-internals.test.ts`.
- Detecting `setCache` by function name means that renaming the `setCacheMiddleware` closure in `cache.ts` silently breaks detection.
- Only routes with `methods.get === true` are considered.
- For a route with several handlers, the first truthy policy found in its stack is used.
