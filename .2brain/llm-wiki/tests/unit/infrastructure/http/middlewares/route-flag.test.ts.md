---
source: tests/unit/infrastructure/http/middlewares/route-flag.test.ts
source_sha256: 22932067feff8a0902b553b7b906e57eaf7586fd6419da93e53a0329cc827499
context_sha256: c66c2545d09002f3c0fa3fb648aef87c96305839a80d6725bfb005941a9a7616
generated_at: 2026-12-14T09:07:12.004465+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/route-flag.test.ts

## Purpose
Unit tests for the `routeFlag` middleware. `routeFlag` lets routes like `DELETE /products/:id/hard` and `DELETE /products/:id?hardDelete=true` reach the same controller with a single input declaration. These tests pin the middleware's own behaviour; the underlying mechanism (express keeping a mutated `request.params` for the rest of the handler chain) is covered by the products/users integration suites.

## Key elements
- `makeRequest(params)`: builds a stubbed express `Request` with only `params` set, via `asStub`.
- `response`: a shared empty stubbed `Response`. The middleware never touches it on the pass path.
- `describe('routeFlag')` cases:
  - Writes the flag onto `request.params` (`{ id: 'abc', hardDelete: 'true' }`) so `readInput` can find it, and calls `next` exactly once.
  - Writes the string `'true'`, not a boolean. A route param is always a string, and `readInput` decodes the declared booleans from string transports.
  - Accepts an explicit value: `routeFlag('hardDelete', 'false')` writes `'false'`.
  - Leaves already-matched params (`id`, `productId`) untouched.

## Relationships
- Tests `routeFlag` from `src/infrastructure/http/middlewares/route-flag.ts`, calling it as `routeFlag(name, value?)(request, response, next)`.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to create typed `Request`/`Response` stubs.

## Notes
- The default flag value is `'true'` (a string), and an explicit second argument overrides it.
- `next` is a `jest.fn()`, and only the first case asserts it was called.
