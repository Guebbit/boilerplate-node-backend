---
source: tests/unit/infrastructure/security/constant-time.test.ts
source_sha256: c1359c3a442e842b42e943a50c69ac8e5c34995cdb3ee62a5dac551065bfe522
context_sha256: ddf9986819a8cf32ae527aa44a66d888f37300b125fa380b1548e3ee26bd0d6d
generated_at: 2026-12-14T09:14:27.549786+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/security/constant-time.test.ts

## Purpose
Unit tests for `constantTimeEqual`, the string-comparison helper in `src/infrastructure/security/constant-time.ts`. The tests check only observable behaviour: equal inputs return `true`, unequal inputs return `false`, and a length mismatch never throws. The file's header comment says the double-hash design (no timing branch on input lengths) cannot be observed from a functional test, so timing is not tested.

## Key elements
- `describe('constantTimeEqual')` holds five cases:
  - Two equal strings (`'shared-secret'`) return `true`.
  - Two different strings of the same length return `false`.
  - Two strings of different lengths return `false` and do not throw.
  - An empty string against a non-empty one returns `false`.
  - Two empty strings return `true`.

## Relationships
- Imports `constantTimeEqual` from `@infrastructure/security/constant-time`, which resolves to `src/infrastructure/security/constant-time.ts`. This is the only module under test.

## Notes
- The tests give no timing guarantee. They cover return values and the absence of a thrown length-mismatch error, not constant-time execution.
- The header comment attributes the "never throws on length mismatch" behaviour to the double-hash approach. A direct fixed-length buffer comparison would throw on differing lengths.
