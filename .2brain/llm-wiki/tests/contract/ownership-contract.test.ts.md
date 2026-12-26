---
source: tests/contract/ownership-contract.test.ts
source_sha256: dee38ba7e6b0ded2c25b428669ad9d62384d50a4ff5793d2b989e8b026995fac
context_sha256: d5dc4b627b16c11cecb73895ea95df0104d771ef7f8bcac649b30c025e0174f3
generated_at: 2026-12-25T00:41:26.579799+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/ownership-contract.test.ts

## Purpose
This is the core half of the ownership sweep (the IDOR row). It checks that another customer's id, sent in a URL or a body, gets the same answer as an id that does not exist. It differs from `authorization-contract.test.ts`, which sweeps permissions (can this role reach this route). This file sweeps ownership: a role that can reach a route, aimed at someone else's row. It has three parts: completeness checks, the sweep for the core family (login sessions and personal tokens), and the core lists.

## Key elements
- **`propertiesOf` / `requestProperties`**: These walk the raw OpenAPI bundle. They find every request body property and query parameter, and record whether each is typed by reference to `#/components/schemas/Id`. They follow `$ref`, `allOf`/`oneOf`/`anyOf` and `items`, and a `trail` guards against self-referencing schemas. The walk uses the raw bundle because the resolved walk in `spec-walk.ts` loses the `$ref` name.
- **`customerRoutes`**: The mounted routes that have an identity guard and whose permissions a `customer` caller holds (checked with `holds`).
- **`derive()`**: Builds the keys from those routes and the contract. A key is `METHOD path` for routes with a path param, and `METHOD path#field` for `Id`-typed body or query properties. It also collects `*Id`-named properties that are not typed `Id`.
- **`deployed()`**: Keeps only the list entries whose module is present in this checkout (`isDeployed`).
- **Completeness `describe` (ids)**: Checks four things. Every derived key is in some `FAMILIES` list. No list entry is stale. No id is listed twice. Every untyped `*Id` property is in `NOT_AN_ID_BY_NAME`.
- **`customerLists` and the list completeness `describe`**: `customerLists` holds customer GET routes with no path id, plus `POST …/search`. It also includes routes guarded by `requireSessionViaCookie` (the stream). The checks are:
  - The derived lists include `GET /account/sessions`, so the check is not vacuous.
  - Every derived list is registered in `LIST_FAMILIES`, with an error message pointing at `OWNED_LIST` or `NOT_A_LIST`.
  - There are no stale or duplicate entries.
  - Every `OWNED_WRITE` entry is still mounted.
- **`seedCore()`**: Seeds a victim's login session and personal token, and authenticates an attacker as a customer.
- **`coreCases(world)`**: Builds `OwnedCase`s for GET and DELETE on `/account/sessions/:sessionId` and `/account/personal-tokens/:id`. Each expects `404`. The foreign case aims at the victim's id. The control case uses `MISSING_ID`.
- **Core sweep `describe`**: Seeds, builds the cases, and checks that the victim's rows are unchanged afterwards. The visible part of this test stops before its `judge` use is shown.

## Relationships
- `tests/support/contract-routes.ts` (`everyMountedRoute`) and `tests/support/routes` (`identityGuardIndex`) supply the mounted routes and guards.
- `src/kernel/ability.ts` supplies `holds`, and `tests/support/callers.ts` supplies `callerAs('customer')`. Together they decide which routes a customer can call.
- `tests/support/owned-ids.ts` holds the classification lists: `FAMILIES`, `LIST_FAMILIES`, `OWNED_WRITE`, `NOT_AN_ID_BY_NAME`, and the `OwnedId` type. This file checks them against what it derives.
- `tests/support/ownership-sweep.ts` supplies `judge`, `OwnedCase` and `Verb`, which run the path-id cases.
- `tests/support/list-sweep.ts` supplies `judgeList`, `judgeWrite`, `reader`, `world`, `ListCase` and `WriteCase` for the list and write cases.
- `tests/support/http.ts` supplies `api`, `authenticateAs` and `authenticateAsRole`. `tests/support/ids.ts` supplies `MISSING_ID`. `tests/support/paths.ts` supplies `isDeployed`.
- `tests/support/contract.ts` (imported as `@tests/contract`) is a side-effect import. `tests/support/spec-walk` supplies `readSpec`.
- `src/modules/personal-tokens/tests/factories.ts` supplies `personalTokenFor`. `src/modules/users/tests/factories.ts` supplies `userRepository`. `src/modules/audit-logs/repository.ts` supplies `auditLogRepository`. These feed the data setup and the checks on the victim's state. The visible part of the file does not show how they are used.

## Notes
- The expected lists are derived from the mounted routes and `openapi.yaml`, not written down. Adding a customer-reachable id, list or write without classifying it fails the completeness tests.
- A path template like `/users/` is normalised with `withoutTrailingSlash`, because the contract and the keys write `/users`.
- The `at` helper casts the first word of a key to `Verb`, on the assumption that it is always a verb.
- The doc comment points to `docs/understand/defences/authorization.md#object-level-whose-row-is-it`.
