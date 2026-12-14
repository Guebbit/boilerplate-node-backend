---
source: src/infrastructure/security/pseudonymise.ts
source_sha256: a07aa0b84b52a5b1c9f61280c189923e2ba79f2fc1f0c8d03d18136be60a1bf2
context_sha256: f0335c69338c35cb1fca0f472c3cb52fcdb691ca912b973aec190ec40b0d86cb
generated_at: 2026-12-14T08:05:08.949051+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/pseudonymise.ts

## Purpose
Provides keyed pseudonymisation (HMAC-SHA256) for identifiers and secrets that must be comparable but not readable: log fields, rate-limit identities and the idempotency fingerprint. A keyed digest resists brute-forcing of guessable values, which a bare hash does not. Subkeys are HKDF-derived from one root secret, one per purpose.

## Key elements
- `PseudonymPurpose`: closed union `'log' | 'rate-limit' | 'idempotency'`. Adding a purpose is a deliberate edit, and digests from one purpose can't be replayed as another's.
- `subkeyFor(purpose)` (private): reads `NODE_PSEUDONYM_KEY` via `pseudonymConfig()` and derives a subkey with `deriveSubkey(root, 'pseudonym/v1/<purpose>')`. Throws `Error('NODE_PSEUDONYM_KEY is not set.')` if the key is unset. There is no built-in fallback key.
- `pseudonymise(purpose, value)`: returns the full HMAC-SHA256 digest as 64 hex characters, keyed by the purpose's subkey. It is deterministic, and callers may truncate the result.
- `correlationDigest(value)`: returns `hmac:` plus the first 12 hex characters of `pseudonymise('log', value)`. It is the single shared digest for log lines and audit rows, so the same value correlates across both.

## Relationships
- `src/infrastructure/security/config.ts` supplies `pseudonymConfig()`, which exposes `NODE_PSEUDONYM_KEY`.
- `src/infrastructure/security/subkey.ts` supplies `deriveSubkey`, which does the HKDF derivation.
- Consumers (from the graph): `src/infrastructure/adapters/logger.ts`, `src/infrastructure/http/middlewares/rate-limit.ts`, `src/infrastructure/http/middlewares/idempotency.ts` and `src/infrastructure/runtime/otel-sdk.ts` take their digests from this module. Per the file's header, they correspond to the `log`, `rate-limit` and `idempotency` purposes.
- Tests: `tests/unit/infrastructure/security/pseudonymise.test.ts` covers it directly. `tests/cross-cutting/crypto-conformance.test.ts`, `tests/cross-cutting/log-redaction-conformance.test.ts`, `tests/integration/span-client-address.test.ts`, `tests/unit/infrastructure/adapters/logger.test.ts` and `tests/unit/infrastructure/runtime/otel-sdk.test.ts` cover it indirectly.

## Notes
- Imports must stay relative. `logger.ts` imports this file, and it sits on jest `globalSetup`'s chain, so alias paths are avoided.
- The `pseudonym/v1/` prefix in the HKDF `info` string binds each key to its purpose and to the scheme version.
- Rotation uses a single root value. Changing it changes all digests once.
- A missing `NODE_PSEUDONYM_KEY` throws at call time, not at import.
- Background is in `docs/understand/security.md#pseudonymised-identifiers`.
