---
source: src/kernel/cookies.ts
source_sha256: 8332519f523d35f920fe8827cf90c84c7ce3172feeeccab7c1401ef194c9cec8
context_sha256: f96ef10dc2727162d37983816f321502c0ed228acfe68adc997d1bada9505c95
generated_at: 2026-12-14T11:03:22.540084+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/cookies.ts

## Purpose
Defines the session cookie's name and the helpers that read it and parse the `Authorization: Bearer` header. The session cookie is a sign-in module's own credential. It is also the SSE-only auth path in `src/kernel/middlewares/authorizations.ts`. Reading an arbitrary cookie is left to `@infrastructure/http/cookies`.

## Key elements
- **`SESSION_COOKIE`**: the cookie name, taken from `cookieData.session.name` (generated in `@infrastructure/http/cookies.generated`). One name serves both session modes. In `jwt` mode the cookie carries the refresh token, and in `cookie` mode it carries the session id. The `__Host-` prefix makes browsers refuse the cookie unless it is `Secure`, has `Path=/` and has no `Domain`. This stops sibling subdomains from setting or overwriting it.
- **`bearerOf(authorization)`**: returns the token from an `Authorization` header that uses the `Bearer` scheme, or `undefined` if the header is absent or uses another scheme. The regex is `/^bearer +(\S+)$/i`, so the scheme word is case-insensitive (RFC 9110 §11.1, RFC 6750 §2.1).
- **`readSessionCookie(request)`**: reads the session cookie from an incoming request. It takes `Pick<Request, 'cookies'>` and delegates to `cookieOf(request, SESSION_COOKIE)`.

## Relationships
- **`src/infrastructure/http/cookies.ts`**: supplies `cookieOf`, the generic cookie reader that `readSessionCookie` wraps.
- **`src/kernel/middlewares/authorizations.ts`**: the file's header comment names it as the SSE-only auth path that uses the session cookie. `bearerOf` is documented as the single parser shared with logout.
- **`src/modules/account/session/*`** (`cookies.ts`, `cookie-strategy.ts`, `jwt-strategy.ts`) and the **account controllers** (`get-oauth-callback.ts`, `get-refresh-token.ts`): session-cookie read sites in the account module. The code states that every session-cookie read site consumes `SESSION_COOKIE`.
- **Tests** (`tests/unit/kernel/bearer.test.ts`, the `cookie-json-forgery*` integration tests, `src/modules/account/tests/factories.ts`): neighbors in the dependency graph. They are presumably exercising these exports.

## Notes
- `bearerOf` must remain the single Bearer parser. The guard that authenticates a request and the logout that retires its credential must read the same token.
- The regex requires one or more spaces after the scheme and a single non-whitespace token, so anything with extra parts is rejected.
