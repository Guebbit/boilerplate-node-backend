---
source: tests/unit/kernel/access-query-core.test.ts
source_sha256: 777a2d8f583a5c1d1a5dfdfd9c346bd489f893fc66a82367843bbdf876ca0bcd
context_sha256: de942e6f46e74e2722b5d3b1f9b52f80178f3e9add96140fce393c841de442ac
generated_at: 2026-12-14T13:59:47.648050+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/access-query-core.test.ts

## Purpose
Unit tests for the access-query helpers in `@kernel/access/query`, run against the core subject `Note` (the file's `@module` doc also mentions `User` rows). They check that each branch of `accessibleFilter`, `accessibleFilterFor` and `hasAnonymousReadScope` yields the expected query filter. The file is tagged `// requires-module: notes`.

## Key elements
- **`OWNER`**: a fixed 24-hex ObjectId string used as the caller's owner id.
- **`describe('accessibleFilter on core subjects')`**: covers these cases:
  - An admin gets `{}`. The comment says "no conditions" must not look like "no rules".
  - A manager reading `Note` gets `{ userId: new Types.ObjectId(OWNER) }`. The owner is an ObjectId, because a string would silently match nothing.
  - A customer with no rule for the subject gets `{ $expr: { $eq: [0, 1] } }`, which is CASL's `EMPTY_RESULT_QUERY`.
  - An anonymous caller (`undefined`) gets the same match-nothing filter.
  - The serialized manager filter must not contain `tenantId`, because this deployment does not store a tenant discriminator.
  - The write action `'admin'` is answered from the same rules: `{}` for an admin and match-nothing for a customer.
  - The platform operator (`asOperator`) is narrowed like a customer.
- **`describe('accessibleFilterFor on core subjects')`**:
  - A caller built with `callerAs('admin')` compiles to `{}`.
  - A `callerAs('customer')` caller gets the same filter as the equivalent `asCustomer()` session.
  - An `undefined` caller is treated as a guest.
- **`noteScope` / `ownRows`**: local scope functions. `noteScope` calls `accessibleFilter` with the `'display'` action. `ownRows` uses the default read action. Both are passed to `hasAnonymousReadScope`.
- **`describe('hasAnonymousReadScope on core subjects')`**:
  - Returns `true` for anonymous compared with itself.
  - Returns `true` for a customer, who reads the same as a guest.
  - Returns `false` for an admin, who reads more.
  - Returns `false` for a manager whose own-rows filter differs from a guest's. The test comment says neither filter is a superset of the other.

## Relationships
- Imports `accessibleFilter`, `accessibleFilterFor` and `hasAnonymousReadScope` from `src/kernel/access/query.ts`. These are the units under test.
- Imports the caller builders `asAdmin`, `asCustomer`, `asManager`, `asOperator` and `callerAs` from `tests/support/callers.ts`. They supply the session and caller contexts.

## Notes
- The `{}` versus match-nothing distinction is deliberate. No rule fails closed instead of producing no filter.
- The tenant test uses a conditioned (manager) filter on purpose. The admin's `{}` could not show a stray tenant clause.
- `hasAnonymousReadScope` expects a module's scope function. The tests pass wrappers around `accessibleFilter` for that.
