---
source: src/modules/audit-logs/account-routes.ts
source_sha256: d1bb7336b65ed4a01ffa6d7adf7a7329b55cf7dec308111d668b6f6e8cf57ef2
context_sha256: 2f5d844b144e7a31b80494893d0fe8ca62be94725f0184e4910e859677e99ede
generated_at: 2026-12-14T11:48:45.535794+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/account-routes.ts

## Purpose
Defines the `/account` router of the `audit-logs` module. It exposes the caller's own list of who opened their data ("consultations"). It is mounted beside the `account` module's own router, the way `addresses` is, because `account` has no `/consultations` route. The header links to `docs/modules/audit-logs.md#the-person-can-see-who-looked`.

## Key elements
- `accountRouter`: an Express `Router` and the file's only export.
- `getAuth` (router-level middleware): resolves the session for the routes below. Each route then declares whether it needs one.
- `noStore` (router-level middleware): marks responses as never cacheable, because they hold personal data about the caller. This matches `account`'s own router.
- `GET /consultations`: guarded by `isAuth` and handled by `getAccountConsultations`. Under the `/account` mount, this is `GET /account/consultations`.

## Relationships
- `@kernel/middlewares/authorizations` supplies `getAuth`, which runs on every route, and `isAuth`, which guards `/consultations`.
- `@infrastructure/http/middlewares/cache` supplies `noStore`.
- `./controllers/get-account-consultations` supplies the `getAccountConsultations` handler.
- `src/modules/audit-logs/module.ts` is a graph neighbor. Per the header, this router is mounted at `/account` beside `account`'s own router, and `module.ts` is the likely place for that, though the file doesn't show it.

## Notes
- The route uses `isAuth`, not `isAuthOrCredential`. A request authenticated with an API key therefore gets a 401.
- Middleware order matters: `getAuth` runs first, then `noStore`, then the per-route `isAuth` check.
