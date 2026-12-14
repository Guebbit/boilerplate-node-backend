---
source: tests/unit/support/response-contract.test.ts
source_sha256: 8175f25f9ae52a0de0e352aa6bed67d2042c02fa22449e5bdda609fec719f6be
context_sha256: 0c90c8dd8760141f4ecc12e8d9543a6033f680c824c0346aadb252acef0bca03
generated_at: 2026-12-14T09:34:41.632302+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/response-contract.test.ts

## Purpose
Unit tests for two helpers from the response-contract test support module: `nullPathsIn`, which locates `null` values in a response body, and `isPackedRuleOperand`, which decides whether a `null` at a given path is an allowed exception. The tests pin down the helpers' behavior so that API-response contract checks (no nulls in responses) are reliable.

## Key elements
- **`describe('nullPathsIn')`**: checks that
  - a body with no `null` returns `[]`. Empty strings, `0`, `false` and `{}` are not treated as null.
  - a top-level null is reported by its key (`['a']`).
  - nested nulls are reported as dot-joined paths, with array indices as numbers (e.g. `items.0.metadata.changes.x.to`).
  - a body that is itself `null` is reported as `'(body)'`.
- **`describe('isPackedRuleOperand')`**: takes an `operationId` and a null's path. It is tested against the rule path `tenant.0.2.deletedAt`:
  - Allowed (`true`):
    - `abilities.<rule>` on `refreshToken`.
    - `account.abilities.<rule>` on `login`, `loginTwoFactor`, `loginRestore` and `getAccount`.
    - `abilities.platform.3.2.deletedAt` on `getAccount`.
  - Refused (`false`):
    - the same shapes on a non-session operation such as `listAuditLogs`, including `items.0.metadata.abilities.<rule>`.
    - any condition field other than `deletedAt` (e.g. `userId`), or anything nested below `deletedAt`.
    - non-condition paths on a session answer, such as `account.abilities.grantableRoles.0` or `account.imageUrl`.

## Relationships
- Imports `nullPathsIn` and `isPackedRuleOperand` through the `@tests/response-contract` alias, which maps to `tests/support/response-contract.ts`. That file holds the implementations under test.

## Notes
- The allowance is narrow. It depends on both the operation (session-style answers only) and the exact path shape (a rule's `deletedAt` operand). Anything else stays a violation.
- Paths use `.` as the separator for object keys and array indices alike.
