---
source: src/modules/audit-logs/account-routes.ts
source_sha256: 96f46182eb5041456b48c964bd02375b933965b5553c164a798b34763e35c64a
context_sha256: 2f5d844b144e7a31b80494893d0fe8ca62be94725f0184e4910e859677e99ede
generated_at: 2026-12-25T00:19:25.982444+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/account-routes.ts

## Purpose
Defines the `/account` router of the `audit-logs` module. It exposes the caller's own list of who opened their data ("consultations"). It is mounted beside `account`'s own router, in the same way as `addresses`, because `account` has no `/consultations` route. Further documentation is in `docs/modules/audit-logs.md#the-person-can-see-who-looked`.

## Key elements
- `accountRouter`: an Express `Router` and the file's only export.
- `accountRouter.use(getAuth)`: resolves the session for the routes below it. Each route then states whether it needs one.
- `accountRouter.use(noStore)`: marks responses as never cacheable, because they hold personal data about the caller. This matches account's own router.
- `GET /consultations` (served as `/account/consultations`) runs these handlers in order:
  1. `isAuthOrOwnerToken`
  2. `requirePermission('read', 'Account')`
  3. `getAccountConsultations`

## Relationships
- `@kernel/middlewares/authorizations` supplies `getAuth`, `isAuthOrOwnerToken` and `requirePermission`. Together they allow a session, or a personal token holding `read:Account`. An API key gets a 401.
- `@infrastructure/http/middlewares/cache` supplies `noStore`.
- `./controllers/get-account-consultations` supplies `getAccountConsultations`, the handler that serves the route.
- `src/modules/audit-logs/module.ts` is the module file. The header says this router is mounted beside `account`'s own, so the module presumably wires `accountRouter` in. The file shown does not confirm this.

## Notes
- Middleware order matters. `getAuth` and `noStore` apply to every route on the router, and authorization is checked per route.
- The router has only this one route.
