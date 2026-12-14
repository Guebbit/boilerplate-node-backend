---
source: tests/unit/infrastructure/object-guards.test.ts
source_sha256: 88b81df299045bad6216ddc56729920092d86c55fd637fae61b35200704f11e5
context_sha256: d50b9cbf25d86f43eb9c92ae528e721f9fb07aad8e7bd7b79cf6000042823de3
generated_at: 2026-12-14T09:10:28.793280+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/object-guards.test.ts

## Purpose
Unit tests for the two helpers exported from `@infrastructure/object-guards`: `stripUndefined` and `fillOmittedWithNull`. The file header explains why `stripUndefined` exists: a key that is present with value `undefined` is treated by Mongoose as "set to nothing", so the schema's `default:` never applies. Dropping the key lets the default take effect.

## Key elements
- **`describe('stripUndefined')`**
  - Drops keys whose value is `undefined`.
  - Keeps `null`, `0`, `''` and `false`. These are values a factory may state deliberately, such as `shippingCost: '0.00'` or `active: false`.
  - Returns `{}` when every value is `undefined`.
  - Does not mutate its input. The source object's keys are still `['a', 'b']` afterwards.
- **`describe('fillOmittedWithNull')`**
  - Takes a body and a list of declared field names. Declared fields that are absent from the body are set to `null`, and fields that are already present are left as they are.
  - With an empty body, every declared field becomes `null`.
  - Keys not in the declared list pass through unchanged (`{ extra: 'x' }` with `['a']` gives `{ extra: 'x', a: null }`).
  - Does not mutate the body it was given.

## Relationships
- Imports `stripUndefined` and `fillOmittedWithNull` from `src/infrastructure/object-guards.ts` (via the `@infrastructure` alias). That module is the only code under test.

## Notes
- The test named "leaves a present field alone" also asserts that the missing field `b` becomes `null`.
- The "does not touch a field the schema never declared" test only pins that the helper does not add or remove undeclared keys. Its comment says a change-set is built from a validated body, so undeclared keys should not normally exist.
- Only `undefined` counts as "unspecified". The tests do not treat `null` as unspecified.
