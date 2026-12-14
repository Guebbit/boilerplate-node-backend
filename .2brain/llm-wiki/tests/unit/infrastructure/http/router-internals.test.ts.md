---
source: tests/unit/infrastructure/http/router-internals.test.ts
source_sha256: af0fb281542bd259b18005cd53f7494f59e00f432b880db61c7fc453216263be
context_sha256: 159984057f9844fca37dbd6aaf7afaabc64d951a6c022b5635045f60decf94c8
generated_at: 2026-12-14T09:08:35.481029+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/router-internals.test.ts

## Purpose
Pins the undocumented Express internals that `tests/support/routes.ts` depends on (`Router.stack`, `layer.route.methods`, `route.stack[].handle`). These are not part of Express's public API, so this test fails loudly in one place if an Express upgrade changes their shape. Otherwise the failure would surface as many unrelated `routes.test.ts` suites erroring with `cannot read properties of undefined (reading 'methods')`. A failure here means the test helper needs updating, not that the application is broken.

## Key elements
- `RouteLayer` (interface): the slice of a route layer the tests read. It has a `route` with `path`, `methods` and `stack[].handle`.
- `UseLayer` (interface): the slice of a middleware layer the tests read. It has no `route`, an optional `name`, and a `handle`.
- `describe('Router.stack shape')`: builds a probe `Router()` with one `use` middleware and one `GET /:id` route (handler `isAuth`). It reads the router's `stack` and destructures it into `[useLayer, routeLayer]`.
- Test cases:
  - The router keeps a `stack` array with exactly 2 layers.
  - The route layer has a `route` with a `methods` object where `methods.get === true`, and `route.stack[0].handle` is a function.
  - The `use` layer has `route === undefined`, so middleware layers can be told apart from route layers.

## Relationships
- Imports `asStub` from `tests/support/stub.ts` (via the `@tests/stub` alias). It casts the router and its private `stack` to the local layer types without TypeScript complaining.

## Notes
- The test relies on layer order: the `use` layer is index 0 and the route layer is index 1, matching registration order.
- The header comment says Express has already once split its router into a separate `router` package, as an example of this surface moving.
- The helper this test guards, `tests/support/routes.ts`, is only named in comments, not imported.
