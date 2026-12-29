---
source: src/modules/account/session/device-cookie.ts
source_sha256: a952e932f4519227ad59a91b8956ed13a109e216cd97e26d7baf723edf01bd09
context_sha256: dbefce169f7060948da56160e499dd5f126f0c6dddc9188729ede72cb3ca3f8e
generated_at: 2026-12-29T06:25:23.294064+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/device-cookie.ts

## Purpose
Implements the OWASP-style "familiar device" cookie. After a fully successful login, the browser is given a cookie so it can keep signing in even if an attacker's guesses have exhausted the account's failure budget. This stops anyone who can spend an account's budget from also locking out its owner. The cookie holds up to five HMAC tokens, one per account. Each token is an HMAC of the normalised email under `NODE_DEVICE_COOKIE_SECRET`. A token proves nothing about a password and names no one. It only skips the per-account failure budget, never the per-address or per-block budgets.

## Key elements
- `DEVICE_COOKIE`: the cookie name, taken from `cookieData.device.name`. It uses the `__Host-` prefix.
- `holdsDeviceCookie(request)`: returns true if the cookie carries a token that verifies, with `constantTimeEqual`, for the account named in the request body's `email`.
- `presentsFailingDeviceCookie(request)`: returns true if the request names an account and presents a cookie, but none of its tokens vouches for that account (forged or stale). It lets guessing a token be rate-limited separately.
- `rememberDevice(request, response, email)`: puts the account's token first, keeps the tokens already held (newest first, at most 5, so the oldest drops), and sets the cookie through `setHostCookie`. It does nothing when no secret is configured.
- Private helpers:
  - `tokenFor`: base64url HMAC-SHA256 of `device:<normalised email>`. It returns `''` when no secret is set.
  - `presentedTokens`: splits the cookie value on `.`.
  - `subjectOf`: reads the body's `email` field.

## Relationships
- `session/config.ts`: `sessionConfig()` supplies `NODE_DEVICE_COOKIE_SECRET`.
- `session/cookies.ts`: `setHostCookie` writes the cookie.
- `@infrastructure/http/cookies.generated`: supplies the cookie name and max age (`cookieData.device`).
- `infrastructure/security/constant-time.ts`: `constantTimeEqual` compares tokens.
- `infrastructure/persistence/normalize-email.ts`: `normalizeEmail` makes token derivation case-insensitive.
- `infrastructure/http/middlewares/rate-limit.ts`: `readBodyField` reads the `email` body field.
- `account/rate-limits.ts`: the file's docs describe use inside a rate limiter's `skip`, and the exported predicates fit that use. The code shown doesn't import it.
- Login controllers (`post-login`, `post-login-2fa`, `post-login-restore`, `get-oauth-callback`): neighbors in the dependency graph. The file's own text says `rememberDevice` runs after a login that fully succeeded.
- `tests/unit/device-cookie.test.ts` covers this file. `tests/unit/cookies.test.ts` covers the neighboring cookie helpers.

## Notes
- It fails closed. With no secret configured, `tokenFor` returns `''`, nothing verifies, and `rememberDevice` sets nothing.
- Without `cookie-parser` mounted, `request.cookies` is absent. `presentedTokens` then returns no tokens instead of throwing, because it runs inside a limiter's `skip` where a throw would turn every login into a 500.
- The subject is only the email named in the request body. A signed-in caller's own address is deliberately not used, because their own cookie would otherwise excuse guesses at another account.
- The `.` separator can't appear in base64url, so a token can't contain it.
- Tokens are renewed on each successful login, and the max age comes from the generated cookie data.
