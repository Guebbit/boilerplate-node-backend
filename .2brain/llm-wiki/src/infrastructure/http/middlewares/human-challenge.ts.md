---
source: src/infrastructure/http/middlewares/human-challenge.ts
source_sha256: 464aaa2c79db077744629634f875ba52a79d66af68c855601730fe965d44c8bd
context_sha256: 956a29001f586d681f11e84954caa79f739f92066d0c4479a22ec7cdd1bd6e5c
generated_at: 2026-12-14T07:51:15.617164+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/human-challenge.ts

## Purpose
Express middleware that gates `signup`, `reset` and `contact` routes when a human-challenge (antibot) provider is selected. The caller must send a token the provider vouches for. With the default `none` provider, the gate does only a registry lookup and calls `next()`, with no header parsing and no network call.

## Key elements
- `humanChallengeGate` (exported `RequestHandler`): the gate itself.
  - If `isHumanChallengeEnabled()` is false, it calls `next()` immediately.
  - Otherwise it resolves the active provider and reads the `antibot-challenge-token` header.
  - A missing token is refused.
  - Otherwise it calls `provider.verify(token, request.ip)`. A verdict of `'ok'` calls `next()`. Any other verdict is refused.
  - If `verify` rejects, the request is refused. An error is never treated as a pass.
- `TOKEN_HEADER` (private constant): `'antibot-challenge-token'`. It is a header so one gate fits any request shape.
- `refuse` (private): calls `refuseAntibot('human-challenge', request, response, 403, [...])`. The error list holds one entry with code `ERROR_CODES.ANTIBOT_VERIFICATION_FAILED` and the translated message `generic.error-antibot-verification-failed`.

## Relationships
- `src/infrastructure/adapters/antibot-providers/index.ts`: supplies `isHumanChallengeEnabled` and `resolveHumanChallengeProvider`. The provider's `verify` method does the actual check.
- `src/infrastructure/http/middlewares/antibot-log.ts`: `refuseAntibot` writes the shared error envelope and logs the refusal.
- `src/infrastructure/i18n/index.ts`: `t()` produces the localized refusal message.
- `src/infrastructure/i18n/context.ts`: a graph neighbor, but this file does not reference it directly.
- `ERROR_CODES` from `@api/error-codes` provides the error code.
- `tests/unit/infrastructure/http/middlewares/human-challenge.test.ts`: the unit tests for this middleware.

## Notes
- Fail-closed: a missing header, a non-`'ok'` verdict and a provider error all produce the same 403 refusal.
- The provider is resolved before the header check, but only when the gate is enabled.
- The handler does not `await`; verification runs through a promise chain with `.then`/`.catch`.
