---
source: tests/support/routes.ts
source_sha256: ee3ef78ae0f56a6399173d7d055f09d38152b124306ce2c9ef6365369446c43e
context_sha256: ad1e8c8e302e301af8edf871c09446315141a2608a95b1108624ea71d4dbe601
generated_at: 2026-12-29T06:45:04.251788+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/routes.ts

## Purpose
Test support for reading a module's route table back out of its Express router, and for mocking the middleware factories so that table is readable. Route files are configuration written as code. A dropped `requirePermission`, a wrong path, or a wrong cache tag fails silently and usually toward more access. This helper lets a test state the whole table (every mounted method, path and middleware chain), so any edit to a route file forces a matching test edit that a reviewer can see.

## Key elements
- `PermissionAsk`: exported interface with `{ action, subject }` for what a `requirePermission` guard asks for.
- `optionsOf(chain, factory)`: exported. Finds the chain entry starting with `factory(` and parses its `key=value` pairs back into an object. It throws if no such entry exists. Positional arguments such as `setCache`'s TTL have no key and are skipped. The file calls this a stopgap over structured labels.
- `cacheMock()`: factory for `jest.mock` of the cache middleware. It spreads the real module, so `noStore` still works. `setCache` and `invalidateCache` become labelled pass-throughs. The `setCache` label records:
  - the TTL
  - `tags`
  - `keyParameters`
  - `keyAs`
  - `browserRevalidate` (default `false`)
  - `languageNeutral` (default `false`)
- `securityMock()`: replaces the rate-limit module. `buildRateLimiter(budget)` is labelled with `budget.namespace`. The three budgets built before the override applies are labelled separately: `rateLimiter` → `global`, `apiKeyLimiter` → `api-key`, `uploadLimiter` → `uploads`.
- `routeFlagMock()`: replaces the route-flag middleware. `routeFlag(flag)` is labelled `routeFlag(<flag>)`.
- `authGuardsMock()`: keeps the real `isAuth`, `requirePermission` and `getAuth`. `requireFreshAuth(tier)` and `requireFreshAuthWhen(_, tier)` are labelled with their step-up tier.
- A storage mock for the upload middleware is also defined. Per the header it wraps the real `upload.image()`. Its code is outside the visible portion of this file.
- Internal helpers:
  - `ROUTE_LABEL`: a `Symbol.for('tests.routeLabel')` key.
  - `labelled(label)`: a bound pass-through function with the label attached.
  - `text`, `list` and `tagsLabel`: render values for labels. `·` marks undefined.
  - `parseValue`: the inverse of the rendering, used by `optionsOf`.
- `RouteRow` and `routeTable`: the file's header says `routeTable` reads the labels back out of the router. `RouteRow` describes a row as `method`, `path`, `chain` and `permissions`. The `routeTable` implementation is not in the visible portion.

## Relationships
- Mocks the middleware modules `cache.ts`, `rate-limit.ts` and `upload.ts` under `src/infrastructure/http/middlewares/`. The first two use `jest.requireActual`, and the header says the upload mock calls the real `upload.image()`.
- Wraps `src/kernel/middlewares/authorizations.ts` via `authGuardsMock`, which passes the real guards through.
- Imports the types `PermissionAction`, `PermissionSubject` and `StepUpTier` from `src/kernel/permissions.ts`.
- Used by the per-module route tests (`account`, `locales`, `notes`, `observability`, `users`, `webhooks`) through `require('@tests/routes')` inside `jest.mock` factories. It is also used by the contract tests `tests/contract/authorization-contract.test.ts` and `ownership-contract.test.ts`, and by `src/modules/locales/tests/contract/api.contract.test.ts`.
- Depends on `asStub` from `@tests/stub` to build a fake request for tag functions.

## Notes
- Each test file must declare its own `jest.mock(...)` calls, because mocks are hoisted per registry. The factory must use `require`, since `jest.mock` factories can't close over scope.
- Express keeps the mounted function, not the call that produced it. Declared functions such as `isAuth` and `requirePermission` keep their names. Factory-built middleware would be anonymous closures with hidden arguments, which is why the labels exist.
- Tag functions are evaluated against a sample request with the path `locale` `pt-br` and the body `tag` `sv-se`. Labels therefore show the canonical tag, for example `locale:pt-BR`.
- `text` uses `JSON.stringify` for objects, so two different cache configs don't both render as `[object Object]`.
- `list` renders `['a','b']` as `a|b`, so an emptied array reads differently from a renamed one.
- `requireFreshAuthWhen` drops its predicate and records only the tier.
- A single route can stack several `requirePermission` guards, and the `permissions` field is meant to list all of them.
