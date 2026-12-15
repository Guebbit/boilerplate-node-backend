---
source: tests/unit/infrastructure/security/pseudonymise.test.ts
source_sha256: 2a7ec6d7246428a36e198690286cb2f1efd3f9e8eb1f9349cac10f325e67a4e1
context_sha256: fa2d90b940883057029183eb239aa8c3aa11344e835c1d1b6a34680d07780051
generated_at: 2026-12-14T13:58:28.686679+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/security/pseudonymise.test.ts

## Purpose
Unit tests for `pseudonymise`, which produces keyed digests of values per purpose. The tests check that the output is stable, depends on the value, the purpose and the root secret, and cannot be reproduced with a bare or single-key hash. They also check that it fails when no root secret is configured.

## Key elements
- **`beforeEach`**: sets `NODE_PSEUDONYM_KEY` to `'a-root-secret-for-tests'` through `setEnvironment`.
- **Stability and format**: `pseudonymise('log', 'ada@example.com')` matches `/^[\da-f]{64}$/` (a full HMAC-SHA256 hex digest). A second call returns the same value.
- **Value sensitivity**: different values (`'a'` vs `'b'`) give different digests.
- **Purpose separation**: the same value under `'log'`, `'rate-limit'` and `'idempotency'` gives three distinct digests.
- **Root-secret sensitivity**: changing `NODE_PSEUDONYM_KEY` mid-test changes the digest.
- **Not a naive hash**: the digest differs from both `sha256('x')` and `HMAC-SHA256(rootSecret, 'x')`. The test builds these with `createHash` and `createHmac` from `node:crypto`. This shows the root secret is not used directly as the HMAC key.
- **Missing root**: with `NODE_PSEUDONYM_KEY` set to `undefined`, the call throws an error matching `/NODE_PSEUDONYM_KEY is not set/u`. There is no built-in fallback key.

## Relationships
- Imports `pseudonymise` from `@infrastructure/security/pseudonymise` (`src/infrastructure/security/pseudonymise.ts`). That function is the only thing under test.
- Imports `setEnvironment` from `@tests/environment` (`tests/support/environment.ts`) to set or unset `NODE_PSEUDONYM_KEY` between and within tests.

## Notes
- The tests read the key on every call. The root-secret test changes the environment after a first call and expects a different result.
- The "not a naive hash" test only shows that the digest differs from those two constructions. The test doesn't say how the real key is derived.
