---
source: src/infrastructure/adapters/antibot-providers/turnstile.ts
source_sha256: 800a79a6fdc18e4b8212c3efd7880bc1a6a5994d5a92ade5e69ce3f5b48040a2
context_sha256: 2db89ab85fe15763840a7ff53bd792b2b025296e9fb9149455b05a05fbedf7ab
generated_at: 2026-12-14T10:29:53.394015+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/antibot-providers/turnstile.ts

## Purpose
Reference implementation of the `HumanChallengeProvider` port using Cloudflare Turnstile. It exposes the public site key and script URL for the client, and verifies client tokens server-side against Cloudflare's `siteverify` endpoint. Selecting it means a third-party script is loaded in pages, with the data-protection implications that follow.

## Key elements
- `turnstileProvider` (exported): a `HumanChallengeProvider` with `name: 'turnstile'`.
  - `publicParameters()` returns `{ siteKey, scriptUrl }`. The site key comes from `NODE_ANTIBOT_TURNSTILE_SITE_KEY` (empty string if unset). The script URL is Cloudflare's hosted Turnstile client script on `challenges.cloudflare.com`.
  - `verify(token, remoteAddress)` calls `siteverify` and catches any rejection, logging a warning and returning `'refused'`.
- `siteverify(token, remoteAddress?)`: POSTs a form-encoded body (`secret`, `response`, optional `remoteip`) to `https://challenges.cloudflare.com/turnstile/v0/siteverify`.
  - It uses a 5000 ms timeout via `AbortSignal.timeout`, and `redirect: 'error'`.
  - A non-OK status is logged and treated as refused.
  - The body is read through `readCappedJson` with `DEFAULT_BODY_CAP_BYTES`.
  - Returns `'ok'` only when `success === true`; otherwise `'refused'`.
- `secretKey()`: reads `NODE_ANTIBOT_TURNSTILE_SECRET` on every call, so a rotation needs no restart. Throws if the secret is empty.
- `logRefusal(errorCodes)`: logs by cause.
  - Secret-related codes (`missing-input-secret`, `invalid-input-secret`) log at `error`.
  - Empty or unrecognised codes log at `warn`.
  - Pure token-related codes (`missing-input-response`, `invalid-input-response`, `timeout-or-duplicate`) are not logged.
- `SECRET_ERROR_CODES` / `TOKEN_ERROR_CODES`: the code sets behind that classification.

## Relationships
- `./index`: supplies the `HumanChallengeProvider` type that `turnstileProvider` implements.
- `../antibot-verdict`: supplies the `RungVerdict` type. This file only returns `'ok'` or `'refused'`.
- `@infrastructure/adapters/config`: `antibotConfig()` provides the site key and secret.
- `@infrastructure/adapters/logger`: used for error and warning logs.
- `@infrastructure/http/read-capped-body`: `readCappedJson` and `DEFAULT_BODY_CAP_BYTES` bound the size of Cloudflare's response.

## Notes
- Fail-closed: a non-200 status, timeout, network error, redirect, malformed body or missing `success` all yield `'refused'`, never a pass.
- A missing secret throws inside `siteverify`. `verify` catches it and returns `'refused'`, logging a warning, so the misconfiguration surfaces only as refusals.
- Neither the token nor the secret is logged, only Cloudflare's error codes. Codes from the response body are filtered to strings.
- The `// Stryker disable` markers around the logging calls exclude them from mutation testing.
