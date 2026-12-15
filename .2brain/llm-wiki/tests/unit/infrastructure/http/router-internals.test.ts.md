---
source: tests/unit/infrastructure/http/router-internals.test.ts
source_sha256: af0fb281542bd259b18005cd53f7494f59e00f432b880db61c7fc453216263be
context_sha256: 159984057f9844fca37dbd6aaf7afaabc64d951a6c022b5635045f60decf94c8
generated_at: 2026-12-14T13:51:49.642536+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/router-internals.test.ts

## Purpose
Pins the undocumented Express internals (`Router.stack`, `layer.route.methods`, `route.stack[].handle`) that a shared test helper, `tests/support/routes.ts`, is built on. These aren't part of Express's public API, so this test fails loudly in one place if an Express upgrade changes their shape. Without it, the same change would surface as many failures across the `routes.test.ts` suites, with no pointer to the helper that broke. A failure here means that helper needs updating, not that the application is broken.

## Key elements
- **`RouteLayer`** (interface): the slice of a route layer the tests read. It has a `route` with `path`, a `methods` map, and a `stack` of `{ handle }`.
- **`UseLayer`** (interface): the slice of a middleware layer the tests read. `route` is always undefined. It also has an optional `name` and a `handle`.
- **`describe('Router.stack shape')`**: builds a probe `Router()` with one `use` middleware and one `get('/:id')` route whose handler is a named function `isAuth`. It then reads the router's `stack` as `[useLayer, routeLayer]`.
  - Test 1: `stack` is an array of length 2.
  - Test 2: the route layer has a defined `route`, `route.methods` is an object with `get === true`, and `route.stack[0].handle` is a function.
  - Test 3: the use-layer has no `route`, so it can be told apart from route layers.

## Relationships
- Imports `asStub` from `@tests/stub` (`tests/support/stub.ts`). It uses it to cast the router and its private `stack` to the loose test-only types.

## Notes
- The tests cover only structural shape, not application behavior.
- The `name` field on `UseLayer` and the `isAuth` function name are declared or set in the file but not asserted.
