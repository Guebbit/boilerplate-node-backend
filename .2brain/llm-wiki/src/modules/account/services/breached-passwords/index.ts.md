---
source: src/modules/account/services/breached-passwords/index.ts
source_sha256: 56d867cf3bd954ed6bdf0d11ecbc98ee8ee3b7cdc5b44f38753f1c890240dbe4
context_sha256: 830638f1d2990c1dabefc506ae20aabd2b7a1f46c3e014ab5ad48c67b358ade3
generated_at: 2026-12-14T11:18:47.171795+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/breached-passwords/index.ts

## Purpose
Refuses breached passwords at password-SET time (signup, reset, change). It never runs on login, because rejecting a login would confirm a guess to an attacker and lock out the user it is meant to help. It has two independent checks: a bundled list of common breached passwords, and the HIBP k-anonymity range API. Both fail open.

## Key elements
- `bundledList` (private): a `Set` loaded synchronously at import time from `rules.breached-passwords.txt`, two directories above this file. It holds one entry per non-empty line. Matching is exact and case-sensitive. The file is built by `src/modules/account/scripts/refresh-breached-passwords.ts`.
- `isInBundledBreachList(password)`: rung 1. It is a synchronous set lookup with no network call.
- `parseRangeLine(line)` (private): parses an HIBP `suffix:count` line. It returns `undefined` if the suffix is missing or the count isn't finite.
- `checkHibpRange(password)`: rung 2.
  - It SHA-1 hashes the password and sends only the 5-hex-character prefix to `https://api.pwnedpasswords.com/range/<prefix>`, with `Add-Padding: true`.
  - The request uses `AbortSignal.timeout(NODE_PASSWORD_BREACH_HIBP_TIMEOUT_MS)` and `redirect: 'error'`.
  - A non-OK status throws. Otherwise the body is read with `readCappedText` and `DEFAULT_BODY_CAP_BYTES`, then matched locally on the suffix.
  - Padding entries (count 0) are ignored.
  - It returns `{ breached, count? }`. Any error is logged with `logger.warn` and treated as `{ breached: false }`.
- `checkPasswordBreach(password)`: combines the rungs.
  - If `NODE_PASSWORD_BREACH_LIST` is on and the bundled list hits, it returns `{ breached: true }` without calling HIBP.
  - Otherwise it calls HIBP only if `NODE_PASSWORD_BREACH_HIBP` is enabled.
  - It is the only path that can return `count`, which the advisory endpoint reads.
- `assertPasswordNotBreached(password)`: the check that enforcing paths call. It returns `ResponseErrorItem[]`, which is empty if the password is acceptable. Otherwise it holds a single `fieldError('password', t('validation.password-breached'))`. The error never says which rung matched.

## Relationships
- `src/modules/account/config.ts` supplies `breachedPasswordsConfig()`: the list toggle, the HIBP toggle and the HIBP timeout.
- `src/infrastructure/http/read-capped-body.ts` supplies `readCappedText` and `DEFAULT_BODY_CAP_BYTES`, which limit the size of the HIBP response.
- `src/infrastructure/http/response.ts` supplies `fieldError` and `ResponseErrorItem`.
- `src/infrastructure/i18n/index.ts` supplies `t` for the localized error message.
- `src/infrastructure/adapters/logger.ts` records HIBP failures as warnings.
- Callers: `src/modules/account/services/password.ts`, `src/modules/account/services/signup.ts` and `src/modules/account/services/password-reset.ts` are the set-password paths. `src/modules/account/controllers/post-password-check.ts` is the advisory endpoint. `src/modules/account/tests/unit/breached-passwords.test.ts` covers the module.

## Notes
- Failing open is deliberate: an HIBP outage must not become a signup outage.
- A strength meter (rung 3) exists only in the paired frontend, as advice. Nothing here enforces it.
- The bundled list is read at import time, so a missing file would break module load.
- A PHP twin keeps its own copy of the list.
- The `Stryker disable` comments around the `logger.warn` call exclude it from mutation testing.
