---
source: tests/support/routes.ts
source_sha256: ab86bc9cc20080ce8a994dedbbaef50a1679e8795008bd3c1c32cf62203cb947
context_sha256: d17854bdab7532f35b5dce9d8173e45179181fe099f4bb21f20e89888966fd90
generated_at: 2026-12-14T13:30:30.185804+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/routes.ts

## Purpose
Test helper that reads a module's route table back out of its Express router and supplies Jest mock factories that make middleware factories identifiable. Route configuration fails silently toward more access (a dropped `requirePermission`, a wrong path, a wrong cache tag). Tests that state the entire table (every method, path and middleware chain, in order) turn any such change into a visible test diff. The contract suite alone can't assert that nothing else is mounted.

## Key elements
- `PermissionAsk` – `{ action, subject }` that a `requirePermission` guard checks.
- `optionsOf(chain, factory)` – parses the `key=value` pairs of a labelled factory call (e.g. `setCache`) back out of a chain. It throws if the chain has no `factory(` entry. Positional arguments such as the TTL are skipped. It is a stopgap that parses a string this file built itself.
- `cacheMock()` – replaces the cache middleware module. It spreads the real module, so `noStore` still works.
  - `setCache` is labelled with TTL, tags, `keyParameters`, `keyAs`, `browserRevalidate` and `languageNeutral`.
  - `invalidateCache` is labelled with its tags.
- `securityMock()` – replaces the rate-limit module. It overrides `buildRateLimiter` to label each budget by `budget.namespace`. It also labels the three limiters that the real module builds eagerly: `rateLimiter` as `global`, `apiKeyLimiter` as `api-key` and `uploadLimiter` as `uploads`.
- `routeFlagMock()` – replaces the route-flag middleware with a `routeFlag(<flag>)` label.
- `authGuardsMock()` – keeps the real `isAuth`, `requirePermission` and `getAuth`. It labels `requireFreshAuth(tier)` and `requireFreshAuthWhen(tier)`, so tests can check that a route is gated at the right step-up tier.
- Upload mock (`storageMock`, referenced in the header comment) – wraps the real `upload.image()` rather than stubbing it. Its body is cut off in the visible content.
- Internal, not exported: `ROUTE_LABEL` (a `Symbol.for('tests.routeLabel')`), `LabelledMiddleware`, `RouteRow` (`method`, `path`, `chain`, `permissions`), `labelled`, `passThrough`, `text`, `list`, `tagsLabel` and `parseValue`.
- `routeTable`, which the header says reads the labels back, is not visible in the shown portion.

## Relationships
- It mocks or wraps the real modules `src/infrastructure/http/middlewares/cache.ts`, `rate-limit.ts` and `upload.ts`, and `src/kernel/middlewares/authorizations.ts`. The cache, rate-limit and authorizations mocks spread the actual module into the replacement.
- It imports the types `PermissionAction`, `PermissionSubject` and `StepUpTier` from `src/kernel/permissions.ts`.
- Module unit tests consume it: account, locales, notes, observability, and users (`routes.test.ts` and `role-routes.test.ts`).
- Contract tests also appear as neighbors: `tests/contract/authorization-contract.test.ts`, `ownership-contract.test.ts`, `route-spec-parity.test.ts` and the locales `api.contract.test.ts`.
- It imports `asStub` from `@tests/stub`.

## Notes
- Each test file must declare the mocks itself, because `jest.mock` is hoisted per registry. The factory must use `require`, since `jest.mock` factories can't close over scope. For example: `jest.mock('@infrastructure/http/middlewares/cache', () => require('@tests/routes').cacheMock());`
- Express stores the mounted function, not the call. Declared functions such as `isAuth` and `requirePermission` keep their names. Factory-built closures are anonymous, so their arguments are recorded as labels instead.
- Relabelling `buildRateLimiter` only affects budgets built after the mock is installed. That is why the three limiters built eagerly inside the real module each need their own entry.
- `tagsLabel` calls function-valued cache tags with a sample request (`params.locale: 'pt-br'`, `body.tag: 'sv-se'`). Labels therefore show canonical tags such as `locale:pt-BR`.
- `text` and `list` render `undefined` as `·`. They JSON-stringify objects, so two different options never compare equal as `[object Object]`.
- `browserRevalidate` and `languageNeutral` default to `false` in labels.
