---
source: tests/support/routes.ts
source_sha256: ee3ef78ae0f56a6399173d7d055f09d38152b124306ce2c9ef6365369446c43e
context_sha256: 0833ca80ecad07fed4bbfd1af9c066a536e4a71826d51d89e09ea5a368355fed
generated_at: 2026-12-24T04:33:58.883308+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/routes.ts

## Purpose

Test support for reading a module's route table back out of its Express router. A `routes.ts` is configuration written as code, and mistakes in it (a dropped `requirePermission`, `/:id` instead of `/id`, the wrong cache tag) fail silently toward more access. The contract suite can't assert that nothing else is mounted. This file exposes every mounted method and path, in order, with its middleware chain. Tests can then state the whole table, so any change to it shows up as a test change in the same commit. It also provides Jest mock factories that make factory-built middleware, whose arguments Express would otherwise hide, readable in that chain.

## Key elements

- `optionsOf(chain, factory)`: finds the chain entry starting with `factory(` and parses its `key=value` pairs back into an object. `[a|b]` becomes an array, `·` becomes `undefined`, and booleans and numbers are converted. It throws if no such entry exists. Positional arguments such as `setCache`'s `ttl` have no key and are skipped. The file calls it a stopgap over structured labels.
- `cacheMock()`: mock factory for `@infrastructure/http/middlewares/cache`. It spreads the real module, so `noStore` still works. It replaces `setCache` with a label recording ttl, tags, keyParameters, keyAs, browserRevalidate and languageNeutral, and replaces `invalidateCache` with a label recording its tags.
- `securityMock()`: mock factory for `@infrastructure/http/middlewares/rate-limit`. It relabels `buildRateLimiter(budget)` by `budget.namespace`. It also labels the three limiters built at import time, `rateLimiter` as `global`, `apiKeyLimiter` as `api-key` and `uploadLimiter` as `uploads`.
- `routeFlagMock()`: mock factory for `@infrastructure/http/middlewares/route-flag`. It labels each middleware `routeFlag(<flag>)`.
- `authGuardsMock()`: mock factory for `@kernel/middlewares/authorizations`. It keeps the real `isAuth`, `requirePermission` and `getAuth`. It labels `requireFreshAuth(tier)` and `requireFreshAuthWhen(tier)` so tests can assert the step-up tier.
- A mock for `upload` (`storageMock`) is described in the header comment as wrapping the real `upload.image()`. The visible part of the file ends before its definition.
- `PermissionAsk` (exported interface): the `{ action, subject }` that a `requirePermission` guard asks for.
- Internal helpers:
  - `ROUTE_LABEL` is a `Symbol.for('tests.routeLabel')` property that carries the label on a mock middleware.
  - `labelled` and `passThrough` build a fresh pass-through middleware that carries a label.
  - `text`, `list` and `tagsLabel` render arguments for a label.
  - `parseValue` is the inverse of the rendering.
  - `RouteRow` is the shape of a route-table row: `method`, `path`, `chain` and `permissions`.
- The header comment documents `routeTable`, which reads the labels back. Its definition is not in the visible portion of the file.

## Relationships

- Mocks and wraps `src/infrastructure/http/middlewares/cache.ts`, `rate-limit.ts` and `upload.ts`. For cache and rate-limit the mock factories spread the real module's exports.
- Wraps `src/kernel/middlewares/authorizations.ts` through `authGuardsMock`, and imports `PermissionAction`, `PermissionSubject` and `StepUpTier` types from `src/kernel/permissions.ts`.
- Imports `asStub` from `@tests/stub` to build a fake request for tag functions.
- Consumed by the tests that assert on route tables, which are expected to be the cross-cutting and contract tests and the module route tests listed as neighbors. Examples include `src/modules/notes/tests/unit/routes.test.ts`, `tests/contract/route-spec-parity.test.ts` and `tests/cross-cutting/write-routes-are-guarded.test.ts`. The visible content doesn't show how each one uses it.
- `tests/support/contract-routes.ts` is a sibling support file.

## Notes

- Each test file must declare the mocks itself, because `jest.mock` is hoisted per registry. Use `require` inside the factory, since factories can't close over scope: `jest.mock('@infrastructure/http/middlewares/cache', () => require('@tests/routes').cacheMock());`
- Express keeps the mounted function, not the call. Declared functions such as `isAuth` and `requirePermission` keep their names. Factory-built middleware arrives as an anonymous closure, which is why the labels exist.
- `buildRateLimiter` is relabelled for every budget built after the mock is installed. The three limiters in `rate-limit` itself are built before the override applies, so each needs its own entry.
- Tag functions are evaluated against a sample request with params `locale: 'pt-br'` and body tag `sv-se`, so labels show canonical tags such as `locale:pt-BR`.
- Rendering is deliberately lossy-safe. Objects are `JSON.stringify`-ed, not `String()`-ed, so different configurations don't compare equal. Empty arrays render differently from `·` (undefined).
- `browserRevalidate` and `languageNeutral` default to `false` in the label.
