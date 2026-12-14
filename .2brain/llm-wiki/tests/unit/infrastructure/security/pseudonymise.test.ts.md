---
source: tests/unit/infrastructure/security/pseudonymise.test.ts
source_sha256: 2a7ec6d7246428a36e198690286cb2f1efd3f9e8eb1f9349cac10f325e67a4e1
context_sha256: fa2d90b940883057029183eb239aa8c3aa11344e835c1d1b6a34680d07780051
generated_at: 2026-12-14T09:14:33.363273+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/security/pseudonymise.test.ts

## Purpose
Unit tests for `pseudonymise`, verifying that its digests are stable, keyed by a root secret, and separated per purpose. It also checks that the function fails closed when no root secret is configured.

## Key elements
- `beforeEach` sets `NODE_PSEUDONYM_KEY` to `'a-root-secret-for-tests'` via `setEnvironment`, so every test starts with a known root key.
- **Stable, full digest:** `pseudonymise('log', 'ada@example.com')` matches `/^[\da-f]{64}$/` (64 hex characters, described as HMAC-SHA256) and is identical on repeat calls.
- **Value sensitivity:** different values give different digests for the same purpose.
- **Purpose separation:** `'log'`, `'rate-limit'` and `'idempotency'` with the same value yield three distinct digests.
- **Root-secret sensitivity:** changing `NODE_PSEUDONYM_KEY` changes the digest for the same purpose and value.
- **Not a trivial digest:** the result differs from both a bare `sha256('x')` and a single-key `HMAC-SHA256(rootSecret, 'x')`. This implies the real key is derived or combined with the purpose.
- **Fail closed:** with `NODE_PSEUDONYM_KEY` set to `undefined`, the call throws an error matching `/NODE_PSEUDONYM_KEY is not set/u`, rather than falling back to a built-in key.

## Relationships
- Tests `pseudonymise(purpose, value)` from `@infrastructure/security/pseudonymise` (`src/infrastructure/security/pseudonymise.ts`).
- Uses `setEnvironment` from `@tests/environment` (`tests/support/environment.ts`) to set and unset `NODE_PSEUDONYM_KEY`.
- Uses `node:crypto` (`createHash`, `createHmac`) only to compute the reference digests that the result must not equal.

## Notes
- The tests do not assert the exact derivation algorithm. They only assert that the output is not the bare or single-key digest.
- Tests rely on `setEnvironment` being re-applied per test (the `beforeEach` call), and the unset test sets the key to `undefined` explicitly.
- `describe`, `it` and `expect` are used without imports, so they are presumably test-runner globals.
