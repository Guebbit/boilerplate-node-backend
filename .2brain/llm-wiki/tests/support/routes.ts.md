---
source: tests/support/routes.ts
source_sha256: ee3ef78ae0f56a6399173d7d055f09d38152b124306ce2c9ef6365369446c43e
context_sha256: 3aff653151c339d494db0f1a85ee8d8634853b40af14169c5c884a815005981e
generated_at: 2026-12-29T05:29:12.218878+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/routes.ts

## Purpose
Test support that reads a module's route table back out of its Express router so tests can state the *entire* mounted table (method, path, middleware chain). Route files fail silently toward more access (dropped `requirePermission`, `/:id` vs `/id`, wrong cache tag), and a contract suite can't prove "nothing else is mounted". This file supplies the jest mocks that make factory-built middleware identifiable in that table. It is imported as `@tests/routes`.

## Key elements
- `PermissionAsk` (exported interface): `{ action, subject }` that a `requirePermission` guard checks.
- `ROUTE_LABEL` (internal symbol, `Symbol.for('tests.routeLabel')`): the property on which mocked factories record the call that produced a middleware.
- `LabelledMiddleware` / `RouteRow` (internal types): `RouteRow` is the walker's row shape: `method`, `path`, `chain`, and `permissions` (every `requirePermission` guard on the route, own stack and router-level `use`).
- `labelled(label)`: builds a fresh pass-through middleware (via `bind`) carrying a label.
- `text`, `list`, `tagsLabel`: render recorded arguments into labels. `·` means undefined, and arrays render as `a|b`. Function-valued cache tags are called with a sample request (`params.locale='pt-br'`, `body.tag='sv-se'`) so the label shows the canonical tag.
- `parseValue` and `optionsOf(chain, factory)` (exported): parse `key=value` pairs back out of a rendered label such as `setCache(...)`. It throws if no entry on the chain starts with `factory(`. Positional args such as the TTL are skipped.
- `cacheMock()`: replaces the cache middleware module. It spreads the real module (so `noStore` still works), then overrides `setCache` and `invalidateCache`. `setCache` records ttl, tags, keyParameters, keyAs, browserRevalidate, and languageNeutral.
- `securityMock()`: replaces the rate-limit module. `buildRateLimiter(budget)` is relabelled by `budget.namespace`. The three prebuilt limiters are labelled `global`, `api-key`, and `uploads`.
- `routeFlagMock()`: labels `routeFlag(<flag>)`.
- `authGuardsMock()`: keeps the real `isAuth`, `requirePermission`, and `getAuth`. It relabels `requireFreshAuth(tier)` and `requireFreshAuthWhen(tier)` so tests can assert the step-up tier.
- An upload mock is also defined; the visible content cuts off partway through its doc comment. It is documented as wrapping the real `upload.image()` (`storageMock`).
- `routeTable` is referenced in the header as the reader of labels. Its definition is not in the visible portion.

## Relationships
- Mocks and wraps the real `cache.ts`, `rate-limit.ts`, `upload.ts`, and `@kernel/middlewares/authorizations`. It spreads each module's actual exports so that named or declared functions survive.
- Uses the `PermissionAction`, `PermissionSubject`, and `StepUpTier` types from `@kernel/permissions`.
- Consumed by `src/modules/notes/tests/unit/routes.test.ts` and by the contract and cross-cutting suites under `tests/`. These include authorization-contract, route-spec-parity, authenticated-controllers, identity-guards-follow-the-spec, limiters-before-the-idempotency-key, raw-body-paths, upload-limiter-routes, worker-routes, and write-routes-are-guarded. They call the mocks from `jest.mock` and read the resulting table.
- Depends on `asStub` from `@tests/stub`.

## Notes
- Each test file must declare its own `jest.mock(...)`, since mocks are hoisted per registry. The factory must use `require('@tests/routes')`, because `jest.mock` factories can't close over scope:
  `jest.mock('@infrastructure/http/middlewares/cache', () => require('@tests/routes').cacheMock());`
- Express keeps the mounted function, not the call. Factory-built middleware would otherwise be anonymous closures with hidden arguments, hence the labels.
- `optionsOf` is a stopgap that parses the rendered label string. This couples it to the label format, and the coupling is confined to this file.
- `securityMock` relabels `buildRateLimiter` for budgets built after the mock is installed. The file's own three limiters were already built by `requireActual`, so each needs its own explicit entry.
- `text` uses `JSON.stringify` for objects rather than `String()`, so different configurations don't all render as `[object Object]`.
