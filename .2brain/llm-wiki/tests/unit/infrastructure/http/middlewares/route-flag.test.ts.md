---
source: tests/unit/infrastructure/http/middlewares/route-flag.test.ts
source_sha256: 22932067feff8a0902b553b7b906e57eaf7586fd6419da93e53a0329cc827499
context_sha256: c66c2545d09002f3c0fa3fb648aef87c96305839a80d6725bfb005941a9a7616
generated_at: 2026-12-14T13:50:14.714458+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/route-flag.test.ts

## Purpose
Unit tests for the `routeFlag` middleware. `routeFlag` lets `DELETE /products/:id/hard` and `DELETE /products/:id?hardDelete=true` reach the same controller with a single input declaration, rather than two entry points. These cases pin the middleware's own behaviour. The end-to-end mechanism is covered by the products/users integration suites. That mechanism relies on express keeping a mutated `request.params` for the rest of the route's handler chain.

## Key elements
- `makeRequest(params)`: builds a request stub via `asStub<Request>({ params })`. Each case overrides only the fields it tests.
- `response`: a shared `asStub<Response>({})`. The middleware never touches the response on the pass path.
- Test cases for `routeFlag`:
  - Writes the flag onto `request.params` (`{ id: 'abc', hardDelete: 'true' }`) and calls `next` exactly once.
  - Writes the string `'true'`, not a boolean. Route params are always strings, and `readInput` decodes the declared booleans from string transports.
  - Accepts an explicit value: `routeFlag('hardDelete', 'false')` writes `'false'`.
  - Leaves params the route already matched (`id`, `productId`) unchanged.

## Relationships
- Tests `routeFlag` from `@infrastructure/http/middlewares/route-flag` (`src/infrastructure/http/middlewares/route-flag.ts`). The call shape is `routeFlag(name, value?)(request, response, next)`.
- Uses `asStub` from `@tests/stub` (`tests/support/stub.ts`) to build typed `Request` and `Response` stubs without full express objects.
- Mentions `readInput` only in comments. It is not imported or exercised here.

## Notes
- The default flag value is `'true'`, as a string. The tests show this, but the default's implementation is in the source file.
- `next` is a `jest.fn()`. Only the first case asserts on it.
