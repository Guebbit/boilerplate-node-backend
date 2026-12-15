---
source: tests/unit/support/response-contract.test.ts
source_sha256: 8175f25f9ae52a0de0e352aa6bed67d2042c02fa22449e5bdda609fec719f6be
context_sha256: 0c90c8dd8760141f4ecc12e8d9543a6033f680c824c0346aadb252acef0bca03
generated_at: 2026-12-14T14:19:47.058381+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/response-contract.test.ts

## Purpose
Unit tests for two helpers from the shared response-contract test support module: `nullPathsIn`, which locates `null` values in a response body, and `isPackedRuleOperand`, which decides whether a null at a given path is an allowed exception. The tests pin down which nulls the contract tolerates and which it still rejects.

## Key elements
- **`describe('nullPathsIn')`**: checks the helper's output.
  - It returns `[]` when the body has no null. Empty strings, `0`, `false` and empty objects don't count as null.
  - A top-level null is named by its key, e.g. `['a']`.
  - Nested nulls are reported as dot-joined paths through objects and array indices, e.g. `items.0.metadata.changes.x.to`.
  - A body that is itself `null` is reported as `'(body)'`.
- **`describe('isPackedRuleOperand')`**: takes an `operationId` and a null's path and returns a boolean. The sample rule path is `tenant.0.2.deletedAt`.
  - Allowed (`true`):
    - `abilities.<rule>` on `refreshToken`.
    - `account.abilities.<rule>` on `login`, `loginTwoFactor`, `loginRestore` and `getAccount`.
    - The `platform` list, e.g. `abilities.platform.3.2.deletedAt` on `getAccount`.
  - Refused (`false`):
    - The same shapes on a non-session operation such as `listAuditLogs`, including `items.0.metadata.abilities.<rule>`.
    - Any condition field other than `deletedAt`, e.g. `userId`, or a path that goes deeper than `deletedAt` (`deletedAt.x`).
    - Nulls outside a packed rule's conditions on a session answer, e.g. `account.abilities.grantableRoles.0` and `account.imageUrl`.

## Relationships
Imports `nullPathsIn` and `isPackedRuleOperand` from `@tests/response-contract`, which corresponds to the neighbor `tests/support/response-contract.ts`. This file is its unit-test suite.

## Notes
- The allowlist depends on the operation. The same path shape is accepted for session-style operations (`refreshToken`, `login*`, `getAccount`) and refused elsewhere.
- The `refreshToken` case uses top-level `abilities`. The login and `getAccount` cases use `account.abilities`, apart from the `getAccount` platform-list test, which uses top-level `abilities.platform`.
