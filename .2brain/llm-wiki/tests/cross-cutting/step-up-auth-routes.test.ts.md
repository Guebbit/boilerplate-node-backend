---
source: tests/cross-cutting/step-up-auth-routes.test.ts
source_sha256: dab09df3dfe6b3e40179803fec3f940904b6627402c442209b1cbdb30d3991f6
context_sha256: f537a7192561795f29093b072c8fdab513ff21e3f53d1f68fd1d24ee553386e9
generated_at: 2026-12-14T13:02:42.184553+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/step-up-auth-routes.test.ts

## Purpose
An app-wide guard test that checks every identity-related route in the account and users routers carries `requireFreshAuth` or `requireFreshAuthWhen` at its assigned tier (critical or sensitive). The expected set is declared once in a table, so a new route has to be added to that table and a removed or re-tiered route fails the test. It covers route-level freshness only. Action-level step-up is declared as `stepUp:` in `shared/authorization-keys.generated.yaml`, enforced by `requirePermission`, and tested in `tests/unit/kernel/step-up.test.ts`.

## Key elements
- `ROUTERS`: maps module names (`account`, `users`) to their Express routers. Table keys use these names.
- `STEP_UP_ROUTES`: the source of truth. Keys have the form `${module} ${METHOD} ${path}`. Values are the exact guard labels the auth mock records, such as `requireFreshAuth(critical)` or `requireFreshAuthWhen(sensitive)`. Some routes carry two labels, for example `account DELETE /` and `account POST /email-change`: a conditional guard plus an unconditional one. Comments in the table give the reason for each tier.
- `mountedStepUps()`: walks each router with `routeSignatures` and `guardsOn`. It keeps only labels starting with `requireFreshAuth(` or `requireFreshAuthWhen(`, and keeps all of them on a route, not just the first. It returns the result keyed like the table.
- Test cases:
  - No stale entry: every table key must be a mounted route.
  - Per-route (`it.each`): each route's guards must contain the expected labels, checked with `arrayContaining`.
  - Exact match: `mountedStepUps()` must `toEqual` the whole table. This catches ungated entries, extra gated routes and tier changes.

## Relationships
- `src/modules/account/routes.ts` and `src/modules/users/routes.ts`: the routers under test, imported as `accountRouter` and `usersRouter`.
- `tests/support/routes.ts`: provides the helpers `guardsOn` and `routeSignatures`. It also provides the mock factories `cacheMock`, `securityMock`, `storageMock` and `authGuardsMock`. These replace the cache, rate-limit, upload and `@kernel/middlewares/authorizations` modules. `authGuardsMock` records the guard labels that the table matches against.
- `tests/contract/authorization-contract.test.ts`: a neighbor in the graph, with no direct import or call in this file.

## Notes
- The `jest.mock` calls must stay ahead of the router imports so the routers mount with the mocked middlewares.
- Only the `account` and `users` routers are swept. A route gated in another router is not covered unless that router is added to `ROUTERS`.
- `account POST /password` and the `users` routes use only the conditional `requireFreshAuthWhen`. By the table's comments, the guard prompts only when the condition applies. For example, `account POST /password` prompts only for accounts with a second factor armed.
- `PUT`/`PATCH /account` are intentionally absent from the table because they no longer carry the guard.
