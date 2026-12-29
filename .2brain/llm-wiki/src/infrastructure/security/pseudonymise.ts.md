---
source: src/infrastructure/security/pseudonymise.ts
source_sha256: a07aa0b84b52a5b1c9f61280c189923e2ba79f2fc1f0c8d03d18136be60a1bf2
context_sha256: 21ee96242e150d8630e5172bd72e472be416161a519ff95320c506505f70493e
generated_at: 2026-12-29T05:23:37.444608+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/pseudonymise.ts

## Purpose
Keyed pseudonymisation of identifiers and secrets that must be comparable but not readable: log fields, rate-limit identities and the idempotency fingerprint. It uses HMAC-SHA256 under a per-purpose subkey, HKDF-derived from one root secret (`NODE_PSEUDONYM_KEY`). A bare hash of a guessable value can be brute-forced, but a keyed digest needs the key.

## Key elements
- `PseudonymPurpose`: closed union `'log' | 'rate-limit' | 'idempotency'`. Adding a purpose is a deliberate edit, and one purpose's digests can't be replayed as another's.
- `subkeyFor(purpose)` (private): reads `NODE_PSEUDONYM_KEY` via `pseudonymConfig()` and derives a subkey with `deriveSubkey(root, 'pseudonym/v1/<purpose>')`. It throws `Error('NODE_PSEUDONYM_KEY is not set.')` if the key is unset.
- `pseudonymise(purpose, value)`: returns the full HMAC-SHA256 digest as 64 hex characters. It is deterministic, and callers may truncate it.
- `correlationDigest(value)`: returns `hmac:` plus the first 12 hex characters of `pseudonymise('log', value)`. Logs and audit rows share it, so the same value correlates across both.

## Relationships
- `./config` supplies `pseudonymConfig()`, which holds `NODE_PSEUDONYM_KEY`.
- `./subkey` supplies `deriveSubkey`, the HKDF step that produces the per-purpose `KeyObject`.
- The module docs say the digests serve log fields, rate-limit identities and the idempotency fingerprint. The neighbours `adapters/log-scrub.ts`, `http/middlewares/rate-limit.ts` and `http/middlewares/idempotency.ts` fit those three roles.
- `tests/unit/infrastructure/security/pseudonymise.test.ts` tests the module directly. The cross-cutting conformance tests (`crypto-conformance`, `log-redaction-conformance`), `span-client-address.test.ts`, `logger.test.ts` and `otel-sdk.test.ts` are related through the dependency graph.

## Notes
- There is no built-in fallback key. A missing `NODE_PSEUDONYM_KEY` makes digesting fail rather than fall back to a guessable key.
- Use relative imports only. `logger.ts` imports this module, and it sits on jest `globalSetup`'s chain.
- Rotation is a single value, so rotating the key changes all digests once.
- The `v1` in the HKDF `info` string ties subkeys to this scheme's version.
- Background is in `docs/understand/security.md#pseudonymised-identifiers`.
