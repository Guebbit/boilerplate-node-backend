---
source: src/kernel/access/query.ts
source_sha256: 71a21d455c2538826fb9a64db369d258a94139f2e636160301dd6646859e8d19
context_sha256: 96618aeafb1150c2aa8b5fe207d396c37cd701b998cb13a6627346b09d7fde8d
generated_at: 2026-12-24T04:24:42.635833+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/access/query.ts

## Purpose
Compiles a caller's CASL rules into the MongoDB filter that restricts a read, using `@casl/mongoose`. The same rules that drive the route guard produce the query filter, so modules don't hand-write their own restriction fragments. Failure is closed: no matching rule yields CASL's `EMPTY_RESULT_QUERY`, a filter that matches nothing, never a missing filter.

## Key elements
- `accessibleFilter(context, subject, action = 'read')` is the session-facing entry point. It resolves the `AuthContext` to a `Caller` with `callerForSubject` and delegates to `accessibleFilterFor`. It returns a fragment to spread into a query (`{ ...accessibleFilter(ctx, 'Note'), status: 'published' }`). An unrestricted caller gets `{}`, not `undefined`.
- `accessibleFilterFor(caller, subject, action = 'read')` is the entry point for routes that both sessions and API keys reach (`request.caller`). It builds the ability with `buildAbility(caller ?? anonymousCaller())` and compiles it with `accessibleBy(...).ofType(subject)`. It then runs `toStorage` and `collapse` on the result.
- `hasAnonymousReadScope(scopeOf, who)` returns true when `JSON.stringify` of the compiled scope for `who` equals that for anonymous. It compares filters, not rows. It exists for an HTTP cache middleware's `scopeKey`, so a caller who reads the same rows as a guest can share the guest's cached response.
- `UNSTORED_FIELDS` is a set containing only `tenantId`. Those fields are stripped from compiled conditions because this deployment's collections have no such column.
- `coerce` and `ownerObjectId` turn a string `userId` into an `ObjectId`. A non-ObjectId id (such as the system actor's `system`) maps to the all-zero `NO_OWNER` id, which matches nothing.
- `toStorage` recursively rewrites a compiled condition. It recurses into arrays and `$`-prefixed keys such as `$or` and `$and`, drops unstored fields, and applies `coerce`.
- `collapse` simplifies a top-level `$or`. If any branch is `{}`, the whole filter becomes `{}`. If there is a single branch, it returns that branch.

## Relationships
- Imports `isObjectIdString` from `src/infrastructure/persistence/create-repository.ts` to decide whether an owner id can be cast.
- Imports `buildAbility` from `src/kernel/ability.ts`. From `src/kernel/permissions.ts` it imports `anonymousCaller`, `callerForSubject`, `PermissionAction` and `PermissionSubject`.
- Imports the `AuthContext` and `Caller` types from `src/types` (see `src/types/auth-context.ts` and `src/types/index.ts`).
- The notes services (`cover.ts`, `crud.ts`, `transition.ts`) are its graph neighbors, which points to them as consumers of the filters. The file's own docs mention `Note` as an example subject.
- Tests: `tests/unit/kernel/access-query-core.test.ts` and `tests/unit/kernel/owner-token-cap.test.ts` exercise it. `tests/unit/infrastructure/http/validation-messages.test.ts` is also linked in the graph.

## Notes
- Dropping `tenantId` keeps a one-site deployment working under the tenant-aware model. Emptying `UNSTORED_FIELDS` would not make a deployment multi-tenant. Most collections have no organisation column, most modules never compile a scoped filter, and the webhooks fan-out matches every enabled subscription.
- A string `userId` left uncoerced would match nothing and hide everything. The coercion to `ObjectId` is deliberate.
- `collapse` is about correctness first and readability second, since `{ $or: [{}, {...}] }` and `{}` return the same rows.
- Along with `src/kernel/outbox.ts`, this is one of the kernel's only Mongo-specific files.
