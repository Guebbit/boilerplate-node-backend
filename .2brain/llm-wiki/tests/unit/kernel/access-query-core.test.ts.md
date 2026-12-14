---
source: tests/unit/kernel/access-query-core.test.ts
source_sha256: 777a2d8f583a5c1d1a5dfdfd9c346bd489f893fc66a82367843bbdf876ca0bcd
context_sha256: de942e6f46e74e2722b5d3b1f9b52f80178f3e9add96140fce393c841de442ac
generated_at: 2026-12-14T09:15:38.790064+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/access-query-core.test.ts

## Purpose
Unit tests for the access-query helpers in `@kernel/access/query`, exercised against the core `Note` subject. They cover each branch of `accessibleFilter`, plus `accessibleFilterFor` and `hasAnonymousReadScope`. The file is tagged `// requires-module: notes`.

## Key elements
- **`OWNER`**: a fixed ObjectId hex string used as the caller's owner id.
- **`describe('accessibleFilter on core subjects')`**:
  - Admin gets `{}` (no narrowing). The comment notes `{}` must differ from `undefined`.
  - Manager reading `Note` gets `{ userId: new Types.ObjectId(OWNER) }`. The ObjectId is required because a string would silently match nothing.
  - Customer, anonymous (`undefined`) and operator callers get the fail-closed filter `{ $expr: { $eq: [0, 1] } }`.
  - A manager's filter must not contain `tenantId`, because this deployment stores no tenant discriminator.
  - A write action (`'admin'`) resolves from the same rules as a read.
- **`describe('accessibleFilterFor on core subjects')`**:
  - A caller built with `callerAs('admin')` gets `{}`.
  - A caller built with `callerAs('customer')` gets the same result as the equivalent session through `accessibleFilter`.
  - `undefined` is treated as a guest.
- **`noteScope` / `ownRows`**: local scope functions, the signature `hasAnonymousReadScope` expects. `noteScope` uses the `'display'` action and `ownRows` uses the default read action.
- **`describe('hasAnonymousReadScope on core subjects')`**:
  - True for anonymous, and for a customer (both read nothing).
  - False for admin, which reads more than a guest.
  - False for a manager under `ownRows`. The filter differs from the guest's rather than being a superset.

## Relationships
- **`src/kernel/access/query.ts`**: the module under test. It supplies `accessibleFilter`, `accessibleFilterFor` and `hasAnonymousReadScope`.
- **`tests/support/callers.ts`**: supplies the caller fixtures `asAdmin`, `asCustomer`, `asManager`, `asOperator` and `callerAs`.
- Also imports `Types` from `mongoose` to build the expected owner ObjectId.

## Notes
- The tests assert the "no rule" case through a concrete filter (`$expr: { $eq: [0, 1] }`). The in-file comment attributes it to CASL's `EMPTY_RESULT_QUERY`.
- The platform operator is treated like a customer: it never reads one site's `Note` rows.
