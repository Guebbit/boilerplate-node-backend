---
source: tests/contract/ownership-contract.test.ts
source_sha256: 6a28cd54ee862a25c7a78f3bd60115dcab9ead020aa8977fb333dbf2b4e9a340
context_sha256: a0f721671e3fbe77c89cc2eadacc65fc8146dcc54cfd6393eaf3fb3fea14f1ef
generated_at: 2026-12-14T12:50:04.855639+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/ownership-contract.test.ts

## Purpose
Core half of the ownership sweep (the "IDOR row"). It asserts that another customer's id, sent in a URL or request body, gets the same answer as an id that does not exist. It also checks that every customer-reachable id and list is classified. That classification is derived from the mounted routes and `openapi.yaml`, not written by hand. It differs from `authorization-contract.test.ts`, which sweeps permissions (can this role reach the route). This file sweeps ownership: a role that can reach the route, aimed at someone else's row.

## Key elements
- **`propertiesOf` / `requestProperties`**: These walk the raw OpenAPI bundle. They collect body and query properties for an operation and mark whether each is typed by reference to `#/components/schemas/Id`. The raw walk is used because the resolved walk in `spec-walk.ts` loses the `$ref` name. A `trail` guards against self-referencing schemas.
- **`follow`**: Resolves a `$ref` into `components.schemas`.
- **`withoutTrailingSlash`**: Normalises `/users/` to `/users`, because the contract and the keys use that form.
- **`customerRoutes`**: Mounted routes that have an identity guard and whose permissions a `customer` caller holds (checked with `holds`).
- **`derive()`**: Builds the route keys and the untyped `*Id` property names.
  - Keys have the form `METHOD /path` for routes with path params, and `METHOD /path#field` for `Id`-typed body or query fields.
  - Untyped names are properties ending in `Id` that are not typed `Id`.
- **`deployed(entries)`**: Keeps only entries whose module `isDeployed` in this checkout.
- **`customerLists` / `keyOf`**: Customer reads with no path id, plus `POST …/search`. Routes guarded by `requireSessionViaCookie*` (the stream) are included.
- **Completeness `describe` blocks**:
  - Every derived key is in exactly one `FAMILIES` list, and every list entry is still derived.
  - No id is listed twice.
  - No untyped `*Id`-named property is outside `NOT_AN_ID_BY_NAME`.
  - Every customer list is in `LIST_FAMILIES`, with a non-vacuity check that `GET /account/sessions` is found.
  - Every `OWNED_WRITE` entry is still mounted.
- **`seedCore` / `coreCases`**: Seed a victim (`authenticateAs('user')`) and read their session id. Seed an attacker (`authenticateAsRole('customer')`). Build `OwnedCase`s for `GET` and `DELETE /account/sessions/:sessionId`. Each case expects a 404, aimed either at the victim's id or at `MISSING_ID`.
- **Session sweep test**: Checks that the session path id is refused and that the victim's session ids are unchanged. It compares only ids, because `lastUsedAt` moves. It also checks that the case keys match the deployed `OWNED_PATH` entries for `account`. The rest of the file is not shown.

## Relationships
- `src/kernel/ability.ts`: Supplies `holds`, which decides what a customer may call.
- `tests/support/owned-ids.ts`: Holds the classification lists the tests compare against (`FAMILIES`, `LIST_FAMILIES`, `OWNED_PATH`, `OWNED_LIST`, `OWNED_WRITE`, `NOT_AN_ID_BY_NAME`).
- `tests/support/contract-routes.ts` and `tests/support/routes.ts`: Provide `everyMountedRoute` and `identityGuardIndex`.
- `tests/support/ownership-sweep.ts`: Provides `judge` and the `OwnedCase` and `Verb` types for path cases.
- `tests/support/list-sweep.ts`: Provides `judgeList`, `judgeWrite`, `reader`, `world`, and the `ListCase` and `WriteCase` types for list and write cases.
- `tests/support/http.ts` and `tests/support/api.ts`: Provide `api`, `authenticateAs` and `authenticateAsRole`, used to issue requests as victim and attacker.
- `tests/support/callers.ts`: Provides `callerAs('customer')`.
- `tests/support/paths.ts`: Provides `isDeployed`.
- `tests/support/ids.ts`: Provides `MISSING_ID`.
- `tests/support/contract.ts`: Imported through `@tests/contract` for its side effects.
- `@tests/spec-walk`: Provides `readSpec` and `SchemaNode`.
- `src/modules/users/tests/factories.ts` (`userRepository`), `src/modules/audit-logs/repository.ts` (`auditLogRepository`), and `randomUUID` are imported. Their use falls in the part of the file not shown.

## Notes
- The tests derive their expectations from the code and the spec. A new customer-reachable id or list fails the build until it is added to `owned-ids.ts` with a case. Lists get either an `OWNED_LIST` case or a `NOT_A_LIST` reason.
- List entries for modules that are not deployed in a checkout are filtered out via `isDeployed`.
- Only the `account` (login session) family is swept here. Other families belong to other files.
