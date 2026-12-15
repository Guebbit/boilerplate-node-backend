---
source: tests/unit/infrastructure/security/constant-time.test.ts
source_sha256: c1359c3a442e842b42e943a50c69ac8e5c34995cdb3ee62a5dac551065bfe522
context_sha256: ddf9986819a8cf32ae527aa44a66d888f37300b125fa380b1548e3ee26bd0d6d
generated_at: 2026-12-14T13:58:22.737993+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/security/constant-time.test.ts

## Purpose
Unit tests for `constantTimeEqual`, the constant-time string comparison helper. The tests check behaviour only: equal inputs return `true`, unequal inputs return `false`, and a length mismatch never throws. The file's header comment says the helper's real security property is that it doesn't branch on the inputs' own lengths, via a double-hash. A functional test can't observe that property, so it isn't tested here.

## Key elements
- `describe('constantTimeEqual')` holds five cases:
  - Equal strings (`'shared-secret'`) return `true`.
  - Different strings of the same length (`'aaaaaaaa'` vs `'bbbbbbbb'`) return `false`.
  - Different strings of different lengths return `false` and do not throw.
  - An empty string against a non-empty one returns `false`.
  - Two empty strings return `true`.

## Relationships
- Imports `constantTimeEqual` from `@infrastructure/security/constant-time`, which resolves to `src/infrastructure/security/constant-time.ts`. That function is the only code under test.

## Notes
- The tests can't detect a timing regression. A change that reintroduced a length-dependent branch would still pass as long as its results stayed correct.
- The "without throwing" case guards against a length-mismatch error. Node's `crypto.timingSafeEqual` throws on unequal-length buffers, but the test file itself doesn't say how the implementation avoids that.
