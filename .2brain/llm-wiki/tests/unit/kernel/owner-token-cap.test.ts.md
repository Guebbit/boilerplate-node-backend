---
source: tests/unit/kernel/owner-token-cap.test.ts
source_sha256: 2d08bd2e89d15069ea5176f3cd1e9c466a2396628d45de63a380a72a4ac86273
context_sha256: d8572c1316e62cd52e9e1f65a209f6d08bece36e761d94d5bbdeb9c8635a5f7a
generated_at: 2026-12-24T04:37:28.010617+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/owner-token-cap.test.ts

## Purpose
Unit tests for the "owner cap" on personal tokens. A token's effective permissions are its `tokenRules` intersected with what its owner holds now, plus the guest baseline. The cap is applied in `callerInScope`, so a guard (`callerForSubject`) and a read (`accessibleFilter`) that rebuild the caller get the same result. Every expected rule list is written out by hand.

## Key elements
- `tokenOf(owner, tokenRules)`: test helper. It turns an owner `AuthContext` into the context `getAuth` builds for a token, with `authTime: 0`, `amr: []` and the given `tokenRules`.
- `sorted(rules)`: test helper that returns an order-independent copy of a rule list, for comparison.
- `describe('the owner cap in callerInScope')` checks that:
  - a token holds only the rules it names that its owner also holds, and none of the owner's other rules;
  - a rule the owner lost (a demoted manager) is dropped;
  - a rule the owner holds but the token doesn't name is not added;
  - a staff rule is removed while `authenticatorArmed` is `false`, and comes back when it is armed;
  - an empty `tokenRules` list gives no permissions and does not fall back to the owner's;
  - guest rules (`AUDIENCE_ROLES.guest.permissions`, stubbed with `jest.replaceProperty`) are always kept;
  - a token holds nothing in the `platform` scope, even when the platform role lists the named rule;
  - a plain session with no token rules is not capped, so the manager keeps the full set of `Note` and `Translation` rules.
- `describe('the cap reaches every way a request rebuilds its caller')` checks that:
  - `callerForSubject` drops a rule the owner lost;
  - `accessibleFilter` includes the owner's id while the owner is a manager, and returns the match-nothing filter `{ $expr: { $eq: [0, 1] } }` after demotion;
  - `accessibleFilter` is not widened to the staff `readAll` door when the token names only `read:Note`.

## Relationships
- `@kernel/permissions` provides `callerInScope`, `callerForSubject` and `AUDIENCE_ROLES`, which are the units under test.
- `@kernel/access/query` provides `accessibleFilter`, which is also under test.
- `@types` provides the `AuthContext` type.
- `@tests/callers` (`tests/support/callers.ts`) provides the `asAdmin`, `asCustomer` and `asManager` fixtures.

## Notes
- The file is tagged `// requires-module: notes`, and the tests rely on the `Note` and `Translation` rule sets.
- Manager rules are `read`, `create`, `update` and `delete` on `Note`. An administrator adds three staff doors, one of which is `readAll`.
- The platform-scope test builds its owner with `roles.platform: 'admin'`, a tenant role, only to get its rules into the platform list.
- The guest-rules test restores the stubbed property in a `finally` block.
