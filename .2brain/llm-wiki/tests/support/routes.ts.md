---
source: tests/support/routes.ts
source_sha256: ab86bc9cc20080ce8a994dedbbaef50a1679e8795008bd3c1c32cf62203cb947
context_sha256: 0833ca80ecad07fed4bbfd1af9c066a536e4a71826d51d89e09ea5a368355fed
generated_at: 2026-12-14T08:50:38.135357+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/routes.ts

## Purpose

Test helpers for reading a module's route table back out of its Express router, and for mocking the middleware factories so their arguments stay visible. A `routes.ts` is configuration written as code and fails silently toward more access: a dropped `requirePermission`, `/:id` in place of `/id`, or the wrong cache tag. Tests assert the entire mounted table (method, path, middleware chain, permissions), so any change to it shows up in the test diff and gets reviewed.

## Key elements

- `PermissionAsk` (exported interface): the `{ action, subject }` that a `requirePermission` guard asks for.
- `RouteRow` (internal interface): one mounted endpoint, with uppercase `method`, Express `path`, `chain` (named or labelled handlers in mount order) and `permissions`. `permissions` collects every `requirePermission` guard on the route, from its own stack and router-level `use`.
- `ROUTE_LABEL` (`Symbol.for('tests.routeLabel')`): the key a mock uses to record the factory call on the middleware it returns. `routeTable` reads it back.
- `labelled(label)`: builds a pass-through middleware (a fresh `bind` of a shared `passThrough`) that carries a label.
- `text`, `list`, `tagsLabel`: render recorded arguments into label strings.
  - Unset values render as `·`.
  - Arrays render as `a|b`.
  - Objects are JSON-stringified, so different configurations never compare equal.
  - Function-valued cache tags are evaluated against a sample request, giving a canonical tag such as `locale:pt-BR`.
- `parseValue`: the inverse of those renderers, used only by `optionsOf`.
- `optionsOf(chain, factory)` (exported): finds the `factory(` entry on a chain and parses its `key=value` pairs back into an object. It throws if no such entry exists. Positional arguments, such as `setCache`'s ttl, have no key and are skipped.
- `cacheMock()` (exported): replacement for the cache middleware module.
  - It spreads the real module, so `noStore` still works.
  - `setCache` is labelled with ttl, tags, keyParameters, keyAs, browserRevalidate and languageNeutral.
  - `invalidateCache` is labelled with its tags.
- `securityMock()` (exported): replacement for the rate-limit module.
  - `buildRateLimiter` is relabelled by `budget.namespace`, which relabels every budget built from it.
  - `rateLimiter`, `apiKeyLimiter` and `uploadLimiter` are labelled `global`, `api-key` and `uploads`.
- `routeFlagMock()` (exported): labels `routeFlag(<flag>)`.
- `authGuardsMock()` (exported): keeps the real `isAuth`, `requirePermission` and `getAuth`, and labels `requireFreshAuth(<tier>)` and `requireFreshAuthWhen(<tier>)`, so tests can check the step-up tier as well as which routes are gated.
- An upload mock (`storageMock`, per the header) wraps the real `upload.image()`. The rest of the file, including `routeTable`, is not visible in the excerpt this page was written from.

## Relationships

- Mocks stand in for `src/infrastructure/http/middlewares/cache.ts`, `rate-limit.ts` and `upload.ts`, and for `src/kernel/middlewares/authorizations.ts`. Each mock spreads or calls through to the real module.
- Imports the `PermissionAction`, `PermissionSubject` and `StepUpTier` types from `src/kernel/permissions.ts`.
- `src/modules/notes/tests/unit/routes.test.ts` and the `tests/contract/` and `tests/cross-cutting/` route tests are the consumers (the contract tests are `authorization-contract` and `route-spec-parity`). The cross-cutting tests cover authenticated controllers, identity guards, limiter ordering, raw-body paths, upload limiters and guarded write routes.
- `tests/support/contract-routes.ts` is a sibling support module for route data. The visible portion of this file does not show how the two interact.

## Notes

- Each test file must declare its own `jest.mock` call, because mocks are hoisted per registry. The factory must use `require`, since `jest.mock` factories cannot close over scope:
  `jest.mock('@infrastructure/http/middlewares/cache', () => require('@tests/routes').cacheMock());`
- Express stores the mounted function, not the call that produced it. Declared functions such as `isAuth` and `requirePermission` keep their names. Factories such as `setCache(...)` produce anonymous closures, which is why the mocks attach labels.
- `securityMock` only relabels budgets built through `buildRateLimiter` after the mock is installed. The file's own three limiters were built for real by `requireActual`, so each needs its own entry.
- `optionsOf` is a stopgap that parses the rendered label string. This file owns the label format, so format coupling stays here and not in module tests.
