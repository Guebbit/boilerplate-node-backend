---
source: src/modules/account/oauth/deletion-redirect.ts
source_sha256: f575429d652ba04711ff15e0a521b1aec6347f0c13e9be60e61018820a7293cb
context_sha256: 248eb7dd26c175cfaba0cb2e19f8a1d02fa26bff0326871866e0c50220dae099
generated_at: 2026-12-29T06:19:17.477598+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/oauth/deletion-redirect.ts

## Purpose
Carries the OAuth deletion-grace "claim check" (minted by `buildDeletionPending`) across the provider's redirect in a cookie instead of the URL. It mirrors what `./mfa-redirect.ts` does for the 2FA challenge. `POST /account/login/restore` reads the cookie when its body omits `challenge`.

## Key elements
- `createDeletionChallengeCookie(response, challenge, expiresAt)`: sets the cookie via `setHostCookie`. The max age is `expiresAt` minus now, floored at 0, so the cookie lives as long as the claim check.
- `destroyDeletionChallengeCookie(response)`: clears the cookie using `hostCookieOptions()`. Call it once the check is spent.
- `readDeletionChallengeCookie(request)`: returns the cookie value, or `undefined` if it wasn't set, using `cookieOf`.
- `DELETION_CHALLENGE_COOKIE` (private): the cookie name, taken from `cookieData.oauthDeletionChallenge.name` in the generated cookie data.

## Relationships
- `src/infrastructure/http/cookies.ts`: provides `cookieOf`, which the read helper uses. The cookie name comes from the sibling `cookies.generated` module.
- `src/modules/account/session/cookies.ts`: provides `setHostCookie` and `hostCookieOptions`, which the create and destroy helpers use. Because the same options are used for set and clear, the clear matches the cookie that was set.
- `src/modules/account/controllers/get-oauth-callback.ts`: the OAuth callback controller. The doc comments refer to "the callback's redirect response", which is where the cookie is set.
- `src/modules/account/controllers/post-login-restore.ts`: the restore endpoint. It reads the cookie when the body has no `challenge`, and the clear helper is for use after the check is spent.
- `src/modules/account/tests/unit/cookies.test.ts`: unit tests in the cookies test suite, listed as a neighbor in the dependency graph.

## Notes
- `expiresAt` must be an ISO 8601 string. An already-expired value gives a max age of 0.
- The claim check is the plaintext value from `buildDeletionPending`, so it is stored as given.
