---
source: src/kernel/access/query.ts
source_sha256: 71a21d455c2538826fb9a64db369d258a94139f2e636160301dd6646859e8d19
context_sha256: 48cc6c58fe24e4223bdf635e8f20c07f70734fd50464da7afa6025ed2acf352f
generated_at: 2026-12-14T08:07:17.024229+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/access/query.ts

## Purpose
Turns a caller's CASL rules into the MongoDB filter that answers them, so the access restriction is part of the read itself. It uses `@casl/mongoose` to compile the same rules the route guard reads, so modules don't hand-write filter fragments that can silently drift from the rules. It fails closed: a caller with no matching rule gets CASL's `EMPTY_RESULT_QUERY`, which matches nothing, and never a missing filter. It is the kernel's one store-specific (Mongo) file besides `src/kernel/outbox.ts`.

## Key elements
- `accessibleFilter(context, subject, action = 'read')`: takes an `AuthContext` (or `undefined` for anonymous) and returns the filter for that subject and action. It resolves the caller with `callerForSubject`, then delegates to `accessibleFilterFor`. The result is meant to be spread into a query, e.g. `{ ...accessibleFilter(ctx, 'Note'), status: 'published' }`. An unrestricted caller gets `{}`, never `undefined`.
- `accessibleFilterFor(caller, subject, action = 'read')`: the same, for an already-resolved `Caller` (`request.caller`). It serves routes reachable by both a session and an API key. It builds the ability with `buildAbility(caller ?? anonymousCaller())`, compiles with `accessibleBy(...).ofType(subject)`, then runs `toStorage` and `collapse`.
- `hasAnonymousReadScope(scopeOf, who)`: returns true when `JSON.stringify(scopeOf(who))` equals `JSON.stringify(scopeOf(undefined))`, meaning `who` reads exactly what an anonymous caller reads. It compares filters, not rows. It is built for the HTTP cache middleware's `scopeKey`, so callers who read the same rows as a guest can share the guest's cached response.
- `UNSTORED_FIELDS` (internal): a set containing `tenantId`. Those fields are dropped from compiled queries because this deployment's collections don't store them.
- `toStorage` (internal): recursively rewrites the compiled condition, including `$or`/`$and` branches. It strips unstored fields and applies per-field value coercion.
- `coerce` / `ownerObjectId` (internal): converts the string `userId` into an `ObjectId`. A non-ObjectId string maps to `NO_OWNER` (all zeros), which matches no row.
- `collapse` (internal): simplifies an `$or`. If any branch is `{}`, the whole filter becomes `{}`. A single-branch `$or` is unwrapped.

## Relationships
- `@kernel/ability` supplies `buildAbility`, which produces the ability whose rules are compiled.
- `@kernel/permissions` supplies `anonymousCaller`, `callerForSubject`, and the `PermissionAction` and `PermissionSubject` types.
- `@types` (`src/types/auth-context.ts`, `src/types/index.ts`) supplies the `AuthContext` and `Caller` types.
- `@infrastructure/persistence/create-repository` supplies `isObjectIdString`, used to decide whether a caller id can be cast to an `ObjectId`.
- The notes services (`cover.ts`, `crud.ts`, `transition.ts`) are neighbors in the dependency graph and are consumers of these filters.
- Tests: `tests/unit/kernel/access-query-core.test.ts` covers this module. `tests/unit/infrastructure/http/validation-messages.test.ts` is also a graph neighbor.

## Notes
- Failing closed is deliberate. A non-ObjectId owner id (such as the system actor's literal `system`) matches nothing. It never throws a cast error and never widens the filter.
- Dropping `tenantId` is what lets a single-site deployment run the tenant-aware model. Emptying `UNSTORED_FIELDS` would **not** make a deployment pooled. Most collections have no organisation column, most modules never compile a scoped filter, and the webhooks fan-out matches every enabled subscription unconditionally. It would scope only some reads.
- `collapse` is about correctness first and readability second. `{ $or: [{}, { active: true }] }` and `{}` return the same rows, but only the second is readable in a slow-query log.
- `hasAnonymousReadScope` takes the module's own `callerScope`-shaped function, so no subject name is hardcoded here.
