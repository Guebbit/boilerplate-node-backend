---
source: src/kernel/access/query.ts
source_sha256: 71a21d455c2538826fb9a64db369d258a94139f2e636160301dd6646859e8d19
context_sha256: 2174544df428c447393c4cadfc22d43e8c60dadd12d79ed9499696d78f8747b2
generated_at: 2026-12-14T11:02:30.853868+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/access/query.ts

## Purpose
Compiles a caller's CASL rules into the MongoDB filter that restricts a read, so the restriction is applied inside the query by one library. Modules do not hand-write their own filter fragments that could drift from the route-guard rules. It fails closed: no matching rule yields CASL's `EMPTY_RESULT_QUERY`, which matches nothing, and never a missing filter.

## Key elements
- `accessibleFilter(context, subject, action = 'read')`: session-facing entry point. It resolves `callerForSubject(context, subject)` (or `undefined` for anonymous) and delegates to `accessibleFilterFor`. The result is a fragment to spread into a query. An unrestricted caller gets `{}`, not `undefined`.
- `accessibleFilterFor(caller, subject, action = 'read')`: takes an already-resolved `Caller` (`request.caller`, set for sessions and API keys). It builds the ability with `buildAbility(caller ?? anonymousCaller())`, compiles it with `accessibleBy(...).ofType(subject)`, then runs `toStorage` and `collapse`.
- `hasAnonymousReadScope(scopeOf, who)`: returns true when `JSON.stringify(scopeOf(who))` equals the anonymous caller's. It compares compiled filters, not sample rows. It is built for the HTTP cache middleware's `scopeKey`, so callers who read the same rows as a guest can share the guest's cached response.
- `UNSTORED_FIELDS`: set of fields the rules mention but the collections don't store. It currently holds only `tenantId`. `toStorage` drops these fields.
- `coerce` / `ownerObjectId`: convert a string `userId` into an `ObjectId`. A non-ObjectId id maps to the all-zero `NO_OWNER`, so it matches no row.
- `toStorage`: recursively rewrites the compiled query, walking `$`-prefixed arrays and objects. It drops unstored fields and applies `coerce`.
- `collapse` / `matchesEverything`: simplify a top-level `$or`. A `{}` branch turns the whole filter into `{}`, and a single branch is unwrapped.

## Relationships
- `src/kernel/ability.ts`: `buildAbility` supplies the CASL ability that is compiled.
- `src/kernel/permissions.ts`: supplies `anonymousCaller`, `callerForSubject`, and the `PermissionAction` and `PermissionSubject` types.
- `src/types/auth-context.ts` and `src/types/index.ts`: provide `AuthContext` and `Caller`.
- `src/infrastructure/persistence/create-repository.ts`: provides `isObjectIdString`, used to validate owner ids.
- Consumers: the locales module (`src/modules/locales/controllers/get-locale-messages.ts`, `src/modules/locales/routes.ts`, `src/modules/locales/module.ts`, `src/modules/locales/services/actions.ts`, `src/modules/locales/services/capabilities.ts`) and the notes services (`src/modules/notes/services/cover.ts`, `src/modules/notes/services/crud.ts`, `src/modules/notes/services/transition.ts`) use these filters to scope their reads.
- Tests: `tests/unit/kernel/access-query-core.test.ts`.

## Notes
- The file is Mongo-specific. `src/kernel/outbox.ts` is the only other kernel file that is store-specific.
- The `tenantId` stripping exists because this deployment's collections aren't partitioned by tenant. Compiling `tenantId` into a query would match nothing and lock everyone out. Removing `UNSTORED_FIELDS` would **not** make a deployment pooled. Most collections have no organisation column, most modules never compile a scoped filter, and the webhooks fan-out matches every enabled subscription unconditionally.
- Always spread the result into a query, for example `{ ...accessibleFilter(ctx, 'Note'), status: 'published' }`. It is a fragment, not a whole query.
- `collapse` is about correctness first and readability second: `{ $or: [{}, {...}] }` and `{}` return the same rows.
