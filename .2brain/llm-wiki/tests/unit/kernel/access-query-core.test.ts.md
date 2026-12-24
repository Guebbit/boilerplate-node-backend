---
source: tests/unit/kernel/access-query-core.test.ts
source_sha256: 0589502e4c13a51e9ade7475a8de8bc80676347ace9bd8c601f661a26694c814
context_sha256: de942e6f46e74e2722b5d3b1f9b52f80178f3e9add96140fce393c841de442ac
generated_at: 2026-12-24T04:36:47.450952+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/access-query-core.test.ts

## Purpose
Unit tests for the access-filter helpers in `@kernel/access/query`, exercised against the core subjects `Note` and `User`. They check what query filter each caller role compiles to, and whether a caller's read scope matches an anonymous guest's. The file declares `// requires-module: notes`.

## Key elements
- **`accessibleFilter` suite**: covers these cases:
  - Admin with `readAll` gives `{}`. The comment says `{}` is used instead of `undefined` so "no conditions" and "no rules" stay distinct.
  - Manager reading `Note` gives `{ userId: new Types.ObjectId(OWNER) }`. The id must be an ObjectId, because a string would silently match nothing.
  - A customer, an anonymous caller (`undefined`) and the platform operator each get `{ $expr: { $eq: [0, 1] } }`, which is CASL's empty-result query. This is fail-closed.
  - The filter contains no `tenantId` clause, because this deployment does not store a tenant discriminator.
  - The `updateAll` write action resolves from the same rules as reads.
- **`accessibleFilterFor` suite**:
  - A bare-key `admin` caller gives `{}`.
  - A caller built with `callerAs('customer')` gets the same result as the matching session built with `asCustomer()`.
  - An `undefined` caller is treated as a guest.
- **`noteScope` / `ownRows`**: helpers that wrap `accessibleFilter` for `Note` with `readAll` and the default `read` action. They match the scope-function signature that `hasAnonymousReadScope` expects.
- **`hasAnonymousReadScope` suite**:
  - True for anonymous compared with itself.
  - True for a customer, since both resolve to "nothing".
  - False for admin, who reads more.
  - False for a manager, whose own-rows filter differs from a guest's without being a superset.
- **`OWNER`**: a fixed ObjectId hex string used as the caller's owner id.

## Relationships
- Imports `accessibleFilter`, `accessibleFilterFor` and `hasAnonymousReadScope` from `src/kernel/access/query.ts`. These are the only code under test.
- Imports the caller fixtures `asAdmin`, `asCustomer`, `asManager`, `asOperator` and `callerAs` from `tests/support/callers.ts`, which build the session and caller inputs.

## Notes
- Several tests assert fail-closed behaviour: a missing rule or a guest yields a match-nothing filter, not an absent filter.
- The tenant test uses a conditioned (manager) filter on purpose. An admin's `{}` could never show a stray tenant clause.
- The operator is treated like a customer here, as "never a reader of one site's rows".
