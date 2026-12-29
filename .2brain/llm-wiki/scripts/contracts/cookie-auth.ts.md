---
source: scripts/contracts/cookie-auth.ts
source_sha256: e7fc6b41150e263f21f4e9a7bc1df34d700d6e7ec070ac4ea293260e54c02757
context_sha256: 7ce3906802406626923728364add1b15308e75aa30262fc95f9a6ade0bb2b521
generated_at: 2026-12-29T05:04:18.825407+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/cookie-auth.ts

## Purpose
A post-bundle step that derives the `cookieAuth` security alternative, and the `403` an unsafe cookie request can earn, from `bearerAuth`. In `cookie` mode the `__Host-session` cookie authenticates every route a bearer does, and an unsafe request with a foreign `Origin` is refused with 403 (`kernel/middlewares/authorizations.ts#continueWithCookie`). Deriving the declaration avoids hand-written claims on each operation that no guard backs.

## Key elements
- `withCookieAuth` (exported `Step`): mutates the bundled document in place.
  - It returns immediately if `components.securitySchemes.cookieAuth` is not declared.
  - For each operation from `operationsOf`, it skips operations whose `security` doesn't name `bearerAuth`.
  - It pushes `{ cookieAuth: [] }` onto `security` unless some alternative already has `cookieAuth`.
  - For non-safe methods without an existing `403` response, it adds `403: { $ref: '#/components/responses/Forbidden' }`.
- `takesBearer` (internal): type guard that checks whether a `security` array has an alternative containing `bearerAuth`.
- `SAFE_METHODS` (internal): `get`, `head`, `options`. These get no `403`.

## Relationships
- Imports `operationsOf`, `Operation` and `Step` from `./openapi-document`. It uses them to iterate operations and to type the step.
- The module doc says it runs on the bundled document, like the other post-bundle steps in `./openapi-bundle`.
- `tests/unit/scripts/contracts/cookie-auth.test.ts` is its unit test.
- It references `docs/build/contract-fragmentation.md#what-a-fragment-contains`.

## Notes
- An operation's own `403` is never overwritten, because it is more specific than the origin refusal.
- The step is idempotent for `cookieAuth`, since it checks for an existing alternative before adding one.
- The `403` points to `#/components/responses/Forbidden`. This file doesn't define that component, so it must exist elsewhere in the bundle.
- Operations with no `bearerAuth` get neither the cookie alternative nor the `403`.
