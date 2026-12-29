---
source: scripts/contracts/cookie-auth.ts
source_sha256: e7fc6b41150e263f21f4e9a7bc1df34d700d6e7ec070ac4ea293260e54c02757
context_sha256: 7ce3906802406626923728364add1b15308e75aa30262fc95f9a6ade0bb2b521
generated_at: 2026-12-29T05:50:56.077606+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/cookie-auth.ts

## Purpose
A post-bundle step that derives `cookieAuth` as a second authentication alternative on every operation that already accepts `bearerAuth`, and adds the `403` response that a cookie-authenticated unsafe request can earn (foreign `Origin`). It derives these from `bearerAuth` instead of having each operation declare them by hand. A hand-written declaration would be a published claim with no guard behind it. The behavior being documented comes from `kernel/middlewares/authorizations.ts#continueWithCookie`.

## Key elements
- `withCookieAuth` (exported `Step`): mutates the bundled OpenAPI document in place.
  - Returns immediately if `components.securitySchemes.cookieAuth` is not declared. The comment says a deployment whose sign-in module declares no cookie lists none.
  - For each operation from `operationsOf(document_)` whose `security` names `bearerAuth` in any alternative:
    - Pushes `{ cookieAuth: [] }` if no alternative already has `cookieAuth`.
    - If the method is not safe and `responses` has no `'403'`, adds `'403': { $ref: '#/components/responses/Forbidden' }`.
- `SAFE_METHODS` (private): `get`, `head`, `options`. These get no `403`.
- `takesBearer` (private): type guard. It is true when `security` is an array with an alternative containing `bearerAuth`.

## Relationships
- Imports `operationsOf`, and the `Operation` and `Step` types, from `./openapi-document`.
- Runs on the bundled document, like the other post-bundle steps in `./openapi-bundle`.
- Covered by `tests/unit/scripts/contracts/cookie-auth.test.ts`.
- The docs reference is `docs/build/contract-fragmentation.md#what-a-fragment-contains`.

## Notes
- An operation's own `403` is never overwritten, because it is more specific than the origin refusal.
- The `403` is added by reference to `#/components/responses/Forbidden`. This file does not create that component.
- Operations without `bearerAuth` in `security` (or with no `security`) are untouched.
