---
source: src/kernel/access/query.ts
source_sha256: 71a21d455c2538826fb9a64db369d258a94139f2e636160301dd6646859e8d19
context_sha256: e75d4278abd462c7aa36b471c6a2858d8a77e7deabef6a7ba48aa74ca79fb714
generated_at: 2026-12-29T06:13:22.032175+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/access/query.ts

## Purpose
Compiles a caller's CASL rules into the MongoDB filter that restricts a read, so that the restriction is applied inside the query itself. It uses `@casl/mongoose`, which compiles the same rules the route guard reads. Modules therefore don't hand-write their own filter fragments, which could drift out of sync with the rules without any test failing. It fails closed: no matching rule gives CASL's `EMPTY_RESULT_QUERY` (a filter that matches nothing), never a missing filter. It is the kernel's one Mongo-specific file apart from `../outbox.ts`.

## Key elements
- `accessibleFilter(context, subject, action = 'read')` takes an `AuthContext` (or `undefined` for anonymous). It resolves the caller via `callerForSubject` and delegates to `accessibleFilterFor`. This is the entry point for modules that only see a session.
- `accessibleFilterFor(caller, subject, action = 'read')` takes an already-resolved `Caller` (or `undefined` for anonymous). This is the entry point for routes that both sessions and API keys reach, through `request.caller`. It builds the ability with `buildAbility`, runs `accessibleBy(...).ofType(subject)`, then applies `toStorage` and `collapse` to the result.
- `hasAnonymousReadScope(scopeOf, who)` returns true when `JSON.stringify(scopeOf(who))` equals `JSON.stringify(scopeOf(undefined))`. That means the caller reads exactly what a guest reads. It exists for the cache middleware's `scopeKey` (`infrastructure/http/middlewares/cache.ts`), so a caller with guest-equivalent visibility can share the guest's cached response.
- `toStorage` (internal) recursively rewrites the compiled query into the stored shape. It drops fields in `UNSTORED_FIELDS` and applies `coerce`.
- `UNSTORED_FIELDS` (internal) is the set `{'tenantId'}`. The rules speak `tenantId`, but this deployment's collections don't store it.
- `coerce` (internal) converts `userId` string values to an `ObjectId` via `ownerObjectId`.
- `ownerObjectId` and `NO_OWNER` (internal) map a non-ObjectId id, such as the system actor's `system`, to the all-zero ObjectId. That caller's own-row rule then matches nothing.
- `collapse` (internal) simplifies a top-level `$or`. If any branch is `{}`, the whole filter becomes `{}`. A single branch is unwrapped.

## Relationships
- `@kernel/ability` supplies `buildAbility`.
- `@kernel/permissions` supplies `anonymousCaller`, `callerForSubject`, `PermissionAction` and `PermissionSubject`.
- `@types` (`src/types/auth-context.ts` and `src/types/index.ts`) supplies `AuthContext` and `Caller`.
- `@infrastructure/persistence/create-repository` supplies `isObjectIdString`.
- The neighbor modules under `modules/locales` and `modules/notes` (services such as `actions`, `capabilities`, `cover`, `crud` and `transition`) are listed as dependents. Their services call the filter functions to scope reads. This is inferred from the dependency graph. The file itself shows only the intended usage, spreading the result into a query.
- The tests `access-query-core.test.ts` and `owner-token-cap.test.ts` cover this file.

## Notes
- The result is a fragment to spread into a query, such as `{ ...accessibleFilter(ctx, 'Note'), status: 'published' }`. An unrestricted caller gets `{}`, never `undefined`, so "no conditions" can't be mistaken for "no rules".
- Removing `tenantId` from `UNSTORED_FIELDS` would not make the deployment pooled or tenant-scoped. Most collections have no organisation column, most modules never compile a scoped filter, and the webhooks fan-out matches every enabled subscription unconditionally. Emptying the set would scope only a minority of reads.
- Leaving `userId` as a string would make the filter silently match nothing. The `coerce` step prevents this.
- `hasAnonymousReadScope` compares compiled filters, not sample rows. Only filter equality guarantees the same result set for every possible row. A role change that widens visibility makes the filters unequal automatically, so the cache key needs no separate update.
- `subject` must be one the caller is already in scope for, for example a tenant caller for a tenant subject.
