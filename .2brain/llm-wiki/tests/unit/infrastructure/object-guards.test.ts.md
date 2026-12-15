---
source: tests/unit/infrastructure/object-guards.test.ts
source_sha256: 88b81df299045bad6216ddc56729920092d86c55fd637fae61b35200704f11e5
context_sha256: d50b9cbf25d86f43eb9c92ae528e721f9fb07aad8e7bd7b79cf6000042823de3
generated_at: 2026-12-14T13:53:53.265756+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/object-guards.test.ts

## Purpose
Unit tests for two helpers from `@infrastructure/object-guards`: `stripUndefined` and `fillOmittedWithNull`. The tests pin how unspecified values are handled when building objects for Mongoose. A key set to `undefined` counts as "set to nothing" and stops the schema's `default:` from applying, so such keys must be removed.

## Key elements
- **`describe('stripUndefined')`**
  - Drops keys whose value is `undefined`.
  - Keeps `null`, `0`, `''` and `false`. These are deliberate values, for example `shippingCost: '0.00'` or `active: false`.
  - Returns `{}` when every value is `undefined`.
  - Does not mutate its input. The source object still has all its keys afterwards.
- **`describe('fillOmittedWithNull')`**
  - Leaves a present field's value unchanged and fills absent declared fields with `null`. For example, `({ a: 1 }, ['a', 'b'])` gives `{ a: 1, b: null }`.
  - Fills every declared field that is absent, and only those.
  - Leaves a key outside the declared list as it is. `({ extra: 'x' }, ['a'])` gives `{ extra: 'x', a: null }`. The test comment says change-sets are built from a validated body, so this helper should not introduce undeclared keys.
  - Does not mutate the body it is given.

## Relationships
- Imports `stripUndefined` and `fillOmittedWithNull` from `src/infrastructure/object-guards.ts`, through the `@infrastructure/object-guards` alias. That file is the only module under test.

## Notes
- Only `undefined` means "not specified" for `stripUndefined`. Other falsy values are kept.
- `fillOmittedWithNull` takes a list of declared field names as its second argument. The tests do not show how callers obtain that list.
