---
source: src/kernel/access/query.ts
source_sha256: 71a21d455c2538826fb9a64db369d258a94139f2e636160301dd6646859e8d19
context_sha256: 08688249d00c6f838ad8363ce4f8e7cc9ac4fe79fa326a5f1d4d5dae17de6b00
generated_at: 2026-12-24T23:47:34.602126+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/access/query.ts

## Purpose
Turns a caller's authorization rules into the MongoDB filter that restricts a read, so the restriction is part of the query rather than something each module re-implements. It compiles the same CASL rules the route guard uses (via `@casl/mongoose`), so a caller with broader permissions gets broader results without anyone editing a filter. It fails closed: no matching rule yields CASL's empty-result query, never a missing filter.

## Key elements
- `accessibleFilterFor(caller, subject, action = 'read')` is the main entry point. It builds an ability for the caller (anonymous if `undefined`), compiles it with `accessibleBy(...).ofType(subject)`, rewrites the result with `toStorage`, and simplifies it with `collapse`. Use it for routes that both sessions and API keys reach (`request.caller`).
- `accessibleFilter(context, subject, action = 'read')` is the session-only wrapper. It resolves the caller with `callerForSubject(context, subject)` and delegates to `accessibleFilterFor`. The result is a fragment to spread into a query, and it is `{}` (not `undefined`) for an unrestricted caller.
- `hasAnonymousReadScope(scopeOf, who)` returns true when `JSON.stringify(scopeOf(who))` equals the same call for an anonymous caller. It compares compiled filters, not sample rows. Its docs say it was built for `src/infrastructure/http/middlewares/cache.ts`'s `scopeKey`, so a caller who reads what a guest reads can share the guest's cached response.
- `UNSTORED_FIELDS` is a set containing `tenantId`. Those fields are stripped from compiled filters because this deployment's collections don't store them.
- `coerce` / `ownerObjectId` convert the string `userId` into an `ObjectId`. A non-ObjectId id maps to an all-zero `NO_OWNER` id that matches nothing.
- `toStorage` recursively rewrites CASL's condition objects, including `$or`/`$and` branches. It drops unstored fields and applies `coerce`.
- `collapse` simplifies an `$or`. An empty branch makes the whole filter `{}`, and a single branch is unwrapped.

## Relationships
- Imports `buildAbility` from `src/kernel/ability.ts` and `anonymousCaller`, `callerForSubject`, `PermissionAction` and `PermissionSubject` from `src/kernel/permissions.ts`.
- Imports `isObjectIdString` from `src/infrastructure/persistence/create-repository.ts`.
- Uses the `AuthContext` and `Caller` types from `@types` (`src/types/auth-context.ts` and `src/types/index.ts`).
- The locales services and the notes services (`cover.ts`, `crud.ts`, `transition.ts`) are graph neighbors, which points to them as consumers of the filter helpers. The file's content doesn't show which function each one calls.
- `tests/unit/kernel/access-query-core.test.ts` is the unit test for this file.
- `docs/understand/layers.md` is referenced from the file's header.

## Notes
- Mongo-specific: apart from `src/kernel/outbox.ts`, this is the kernel's only store-specific file.
- Removing `UNSTORED_FIELDS` would not make the deployment multi-tenant. Most collections have no organisation column, many modules never compile a scoped filter, and the webhooks fan-out matches every enabled subscription unconditionally.
- Always spread the returned filter into a larger query. It is a fragment, not a whole query.
- The `collapse` step only improves readability (for example in slow-query logs). It doesn't change which rows match.
