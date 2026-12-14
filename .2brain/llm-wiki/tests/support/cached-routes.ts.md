---
source: tests/support/cached-routes.ts
source_sha256: 2e308feff42fd0f06e468e6e66027458aaaabeaa1fc8dd7de9f87b6e57ae65ec
context_sha256: a8e39c0fb0622875b35cab278f0619a3a421ef01d528a3ac9cf0dee428367540
generated_at: 2026-12-14T08:45:31.742471+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/cached-routes.ts

## Purpose
Test helper that reads a module's real Express routers back and lists the GET routes that declare a cache policy through `privateNoCache`, `publicNoCache` or `setCache`, expressed as OpenAPI paths. It needs the app's modules loaded, so it is for tests only and must not be used by the contract bundler (which would have to boot the app before the files that app imports exist).

## Key elements
- `cachedReadPolicies(mounts)` — returns sorted `[OpenAPI path, x-cache value]` pairs for every GET route with a recognised cache middleware.
- `languageNeutralReads(mounts)` — returns the sorted OpenAPI paths of GET routes whose `setCache` handler has `languageNeutral === true`. This is what a module's own `languageNeutralReads` (collected for `attachLocale`) must list.
- `policyOf` (internal) — maps a handler to its `x-cache` spelling:
  - `privateNoCache` maps to `private-no-cache`.
  - `publicNoCache` maps to `revalidate`.
  - A `setCache` closure maps to its own `cachePolicy`.
  - Anything else maps to `undefined`.
- `isSetCache` (internal) — detects a `setCache` closure by `handle.name === 'setCacheMiddleware'`.
- `toOpenApiPath` (internal) — joins the base path and route path, converts `:id` to `{id}`, and strips a trailing slash (unless the path is just `/`).
- `Layer` (internal interface) — the minimal shape of an Express router layer that the walk reads.

## Relationships
- `@kernel/registry` (`src/kernel/registry.ts`): supplies the `RouteMount` type. Each mount's `basePath` and `routes` (a router) are walked.
- `@infrastructure/http/middlewares/cache` (`src/infrastructure/http/middlewares/cache.ts`): `privateNoCache` and `publicNoCache` are imported and compared by identity. `setCache` is recognised by the name of the closure it returns (`setCacheMiddleware`), and it carries the `cachePolicy` and `languageNeutral` properties that are read.
- `tests/cross-cutting/cache-policy-declared.test.ts` and `tests/integration/language-neutral-routes.test.ts`: neighbors in the dependency graph, most likely the consumers of these helpers. The file content does not show how they use them.

## Notes
- It relies on undocumented Express router internals (`router.stack`, `layer.route`). Per the source comment, `router-internals.test.ts` pins this behavior.
- Detection of `setCache` depends on the closure name `setCacheMiddleware` in `cache.ts`. Renaming it silently breaks detection.
- Only routes with `methods.get === true` are included. Non-route (middleware) layers are skipped.
- `cachedReadPolicies` uses the first handler in a route's stack that yields a policy.
