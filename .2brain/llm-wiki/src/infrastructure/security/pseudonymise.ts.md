---
source: src/infrastructure/security/pseudonymise.ts
source_sha256: a07aa0b84b52a5b1c9f61280c189923e2ba79f2fc1f0c8d03d18136be60a1bf2
context_sha256: 9b081e0def143f55931624a2011ae3547a2374a95bc9ed213a507aa51318f63f
generated_at: 2026-12-29T06:12:23.319727+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/pseudonymise.ts

## Purpose
Provides keyed pseudonymisation of identifiers and secrets that must stay comparable but not readable: log fields, rate-limit identities and the idempotency fingerprint. It uses HMAC-SHA256 under a per-purpose subkey that is HKDF-derived from a single root secret. A bare hash of a guessable value can be brute-forced, but a keyed one cannot be without the key.

## Key elements
- `PseudonymPurpose`: a closed union type, `'log' | 'rate-limit' | 'idempotency'`. Adding a purpose requires a deliberate edit. It also keeps one purpose's digests from being replayed as another's.
- `subkeyFor(purpose)` (internal): reads `NODE_PSEUDONYM_KEY` from `pseudonymConfig()` and derives a subkey via `deriveSubkey(root, 'pseudonym/v1/<purpose>')`. The `info` string binds the key to the purpose and the scheme version. It throws `Error('NODE_PSEUDONYM_KEY is not set.')` if the key is unset.
- `pseudonymise(purpose, value)`: returns the full HMAC-SHA256 digest as 64 hex characters. It is deterministic, and callers may truncate the result.
- `correlationDigest(value)`: returns `hmac:` followed by the first 12 hex characters of `pseudonymise('log', value)`. Log lines and audit rows use it, so the same value gives the same short digest in both.

## Relationships
- `./config` supplies `pseudonymConfig()`, which holds `NODE_PSEUDONYM_KEY`.
- `./subkey` supplies `deriveSubkey`, which does the HKDF derivation.
- The file's own comments say it is used for log fields, rate-limit identities and the idempotency fingerprint. The neighbor files fit those uses:
  - `adapters/log-scrub.ts`
  - `http/middlewares/rate-limit.ts`
  - `http/middlewares/idempotency.ts`
  - `account/rate-limits.ts`
  - `account/mail-budget.ts`
  - `account/session/login-observability.ts`
- `audit-logs/presenter.ts` uses the shared digest so audit rows match log lines, per the `correlationDigest` doc comment.
- The comments say `logger.ts` imports this file.
- Tests cover it in `crypto-conformance.test.ts`, `log-redaction-conformance.test.ts`, `auth-events.test.ts`, `span-client-address.test.ts`, `logger.test.ts` and `otel-sdk.test.ts`.

## Notes
- There is no built-in fallback key. Without `NODE_PSEUDONYM_KEY`, every call throws instead of producing a digest under a guessable key.
- Rotation is a single value, so changing the key changes all digests once.
- The module must use relative imports only. `logger.ts` imports it, and it sits on jest `globalSetup`'s chain.
- Further background is in `docs/understand/security.md#pseudonymised-identifiers`. The header cites EDPB Guidelines 01/2025, RFC 5869 and NIST SP 800-57 §5.2.
