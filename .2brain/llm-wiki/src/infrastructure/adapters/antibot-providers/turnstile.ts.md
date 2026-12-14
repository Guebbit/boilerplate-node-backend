---
source: src/infrastructure/adapters/antibot-providers/turnstile.ts
source_sha256: 800a79a6fdc18e4b8212c3efd7880bc1a6a5994d5a92ade5e69ce3f5b48040a2
context_sha256: 2db89ab85fe15763840a7ff53bd792b2b025296e9fb9149455b05a05fbedf7ab
generated_at: 2026-12-14T07:39:24.770727+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/antibot-providers/turnstile.ts

## Purpose
Reference implementation of the `HumanChallengeProvider` port using Cloudflare Turnstile. It exposes the public site key and script URL to the client, and verifies a client-submitted token server-side against Cloudflare's `siteverify` endpoint. Selecting it means a third-party script ends up in the deployment's pages, which carries data-protection implications.

## Key elements
- `turnstileProvider` (export): the `HumanChallengeProvider` with `name: 'turnstile'`.
  - `publicParameters()` returns `{ siteKey, scriptUrl }`. The site key comes from `NODE_ANTIBOT_TURNSTILE_SITE_KEY`, or `''` if unset. The script URL is Cloudflare's hosted Turnstile client script (`https://challenges.cloudflare.com/turnstile/v0/api.js`).
  - `verify(token, remoteAddress)` calls `siteverify`. Any rejection (timeout, network failure, malformed body) is caught, logged at `warn`, and returned as `'refused'`.
- `siteverify(token, remoteAddress?)`: POSTs a form-encoded body (`secret`, `response`, and optional `remoteip`) to `VERIFY_URL`. It uses a 5000 ms `AbortSignal.timeout` and `redirect: 'error'`. A non-OK status logs a warning and yields `'refused'`. Otherwise the body is read via `readCappedJson` with `DEFAULT_BODY_CAP_BYTES`. `success === true` gives `'ok'`; everything else gives `'refused'`.
- `secretKey()`: reads `NODE_ANTIBOT_TURNSTILE_SECRET` from `antibotConfig()` on every call. It throws if the secret is empty or unset.
- `logRefusal(errorCodes)`: chooses the log level from Cloudflare's `error-codes`.
  - `missing-input-secret` or `invalid-input-secret` (`SECRET_ERROR_CODES`) logs at `error`.
  - An empty code list, or any code not in `TOKEN_ERROR_CODES`, logs at `warn`.
  - Visitor-blaming codes (`missing-input-response`, `invalid-input-response`, `timeout-or-duplicate`) are not logged.
- `VERIFY_URL`, `VERIFY_TIMEOUT_MS`: module constants (Cloudflare `siteverify` endpoint, 5 s timeout).

## Relationships
- `./index`: supplies the `HumanChallengeProvider` type that `turnstileProvider` implements.
- `../antibot-verdict`: supplies `RungVerdict`, the `'ok'` / `'refused'` result type.
- `@infrastructure/adapters/config`: `antibotConfig()` supplies the site key and secret.
- `@infrastructure/adapters/logger`: `logger` is used for `warn` and `error` diagnostics.
- `@infrastructure/http/read-capped-body`: `readCappedJson` and `DEFAULT_BODY_CAP_BYTES` bound the size of Cloudflare's response body.
- `tests/unit/infrastructure/adapters/antibot-providers/turnstile.test.ts`: a unit test file for this module sits among the graph neighbors.

## Notes
- The code fails closed. Every error path resolves to `'refused'`, never a pass.
- A missing secret throws inside `siteverify`. Because `secretKey()` runs while the request is built inside the call, `verify`'s `.catch` turns that throw into a logged `'refused'` too, rather than letting it propagate.
- Logs carry only provider name, status, error codes or the error. They never include the token or the secret.
- Response `error-codes` are treated as untrusted. Only an array of strings is kept, and anything else becomes an empty list.
- `// Stryker disable/restore all` comments exclude the logging calls from mutation testing.
