---
source: src/modules/account/tests/unit/two-factor.test.ts
source_sha256: 626a2a3a25ed5a26820a5394f9949140360a6356638193be73e948988365fc83
context_sha256: b3c1cb73162c387dca627239e4743f3c43048c315d9664e71b9ef692cdde138d
generated_at: 2026-12-14T11:41:31.845719+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/two-factor.test.ts

## Purpose
Unit tests for the pure layers of `account/two-factor/`, with no database involved. They cover TOTP secret encryption, otpauth URI building, TOTP verification against fixed clocks, backup-code generation and salted hashing, delivered-code (email-style) TTL, cooldown and attempt rules, and the initial value of the 2FA disable metric.

## Key elements
- **TOTP secret encryption** – round-trips a secret through `encryptTotpSecret`/`decryptTotpSecret`. Decrypting under a different method id (`method-2`) must throw. The crypto itself is tested elsewhere (`versioned-secret.test.ts`), so these tests only cover the wiring.
- **`buildOtpauthUri`** – checks the `otpauth://totp/` prefix, the URL-encoded account (`person%40example.com`) and that the secret is present.
- **`verifyTotpCode`** – uses Jest fake timers pinned to `FIXED_EPOCH_SECONDS` (2030-01-01Z). Codes come from otplib's `generate` with an explicit epoch. Cases:
  - the current-step code is accepted;
  - a code from an hour away is rejected;
  - replaying a code with `afterTimeStep` set to the matched `timeStep` is rejected.
- **Backup codes** – `generateBackupCodes` returns `BACKUP_CODE_COUNT` distinct codes. `generateBackupCodeSalt` returns a fresh salt each call. `hashBackupCode` is deterministic for the same code and salt, and differs across codes and across salts.
- **Delivered codes** – use a fixed `now` and an `entry()` helper that builds a bare `{ method: 'email' }` `TwoFactorMethodRecord`.
  - `generateDeliveredCode` returns six zero-padded digits, sampled 200 times.
  - A table of `checkDeliveredCode` verdicts (`match`, `miss`, `none`, `expired`) covers attempt-ceiling and TTL boundaries: expiry at exactly `DELIVERED_CODE_TTL_MS` counts as expired, and one ms earlier still matches.
  - `none` is returned when nothing is armed or `codeExpiresAt` is missing.
  - A check does not mutate the record (`codeAttempts` stays 0).
  - `deliveryCooldownRemaining` returns `DELIVERED_CODE_RESEND_SECONDS` right after arming, 0 once that time has elapsed, and 0 if nothing was sent.
  - `armDeliveredCode` stores `hashDeliveredCode(code)`, not the digits and not a plain SHA-256.
  - That hash is also not an HMAC under the raw AES key from `getTotpEncryptionKeyRing()[0].key`.
- **Disable counter** – `getPrometheusMetrics()` output must contain `auth_two_factor_disable_total{method="totp",status="failure"} 0`.

## Relationships
- Imports everything under test from `../../two-factor` (`src/modules/account/two-factor/index.ts`). The side-effect import of `src/modules/account/two-factor/registry.ts` is presumably there so the 2FA method handlers are registered and the metrics are initialised.
- `src/modules/account/session/config.ts` supplies `getTotpEncryptionKeyRing`, used to compute the raw-key HMAC the test must not match.
- `src/infrastructure/observability/metrics-registry.ts` supplies `getPrometheusMetrics` for the disable-counter test.
- `@modules/users` (`src/modules/users/index.ts`) supplies the `TwoFactorMethodRecord` type.
- `otplib` is used independently of the code under test to generate reference codes and secrets.

## Notes
- TOTP tests switch to fake timers inside `try/finally` and always restore real timers.
- The "keyed digest" test requires the delivered-code hash to be an HMAC under `NODE_TOTP_ENCRYPTION_KEY`, because six digits is only a million possibilities and a plain digest would be trivial to brute-force from a database dump.
- A separate test requires that the HMAC not be keyed with the raw AES key ("one key, one purpose").
