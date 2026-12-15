---
source: tests/cross-cutting/account-protection-routes.test.ts
source_sha256: 63a9d4e9a63fea677ac8beb62c23a1b7d19095d388ac2e09ec3de646ad48a021
context_sha256: b6ac347934fe363d8829307749945ea82b273783a1ef55636760c11200f3eb7a
generated_at: 2026-12-14T12:52:15.734569+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/account-protection-routes.test.ts

## Purpose
A completeness guard for the account-protection matrix. Every write route (POST, PUT, PATCH, DELETE) mounted by the `users` module must be either a row in `PROTECTION_ROWS` or an entry in `UNOWNED_WRITES`, which records the reason it is exempt. Adding a new write route makes this test fail until someone decides which list it belongs in.

## Key elements
- `WRITE_METHODS`: the set of state-changing HTTP methods, `POST`, `PUT`, `PATCH` and `DELETE`.
- `mountedWrites()`: collects the route tables of all routers of the `users` module. It keeps only write methods and formats each route as `users ${METHOD} ${path}`.
- Test "lists every write route of users, as a row or as unowned": no mounted write route may be missing from the union of row routes and `UNOWNED_WRITES` keys.
- Test "has no stale entry": every row route and every exemption key must match a mounted write route.
- Test "never lists a route as both a row and unowned": the row routes and the `UNOWNED_WRITES` keys must not overlap.
- Four `jest.mock` calls replace the `cache`, `route-flag`, `upload` and `rate-limit` middlewares with mocks from `@tests/routes`. These are `cacheMock`, `routeFlagMock`, `storageMock` and `securityMock`, each loaded with `jest.requireActual`.

## Relationships
- `tests/support/account-protection-rows.ts` supplies `PROTECTION_ROWS` (each row has a `route`) and `UNOWNED_WRITES` (an object keyed by route). The test checks these lists against the real routes.
- `tests/support/routed-modules.ts` supplies `routersOfModule('users')`, which returns the module's routers.
- `tests/support/routes.ts` (imported as `@tests/routes`) supplies `effectiveRouteTable(router)`, which lists a router's method and path pairs. It also supplies the four middleware mock factories.

## Notes
- Route identifiers must match the format `users ${METHOD} ${path}` exactly. Entries in the rows file and in `UNOWNED_WRITES` need to be spelled the same way.
- The middlewares are mocked so the routers can be loaded and their route tables read. The test never sends requests.
