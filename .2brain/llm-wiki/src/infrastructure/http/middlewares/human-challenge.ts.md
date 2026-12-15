---
source: src/infrastructure/http/middlewares/human-challenge.ts
source_sha256: 464aaa2c79db077744629634f875ba52a79d66af68c855601730fe965d44c8bd
context_sha256: 04ff4ba33b29fb5e2ecb4ab6781607485a5bf41a6d62e25a1292a29022fddd48
generated_at: 2026-12-14T10:42:02.628550+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/human-challenge.ts

## Purpose
Express middleware that gates `signup`, `reset` and `contact` behind a human-challenge (antibot) provider. When a provider is selected, the caller must send a token the provider vouches for. With the default `none` provider, the gate does one registry lookup and calls `next()`, with no header parsing and no network call.

## Key elements
- `humanChallengeGate` (exported `RequestHandler`):
  - If `isHumanChallengeEnabled()` is false, it calls `next()` immediately.
  - Otherwise it resolves the active provider and reads the `antibot-challenge-token` header.
  - A missing token is refused.
  - A present token goes to `provider.verify(token, request.ip)`. `next()` is called only when the verdict is `'ok'`. Any other verdict is refused.
  - If `verify` rejects, the request is also refused.
- `TOKEN_HEADER` (private): the constant `'antibot-challenge-token'`. A header is used so one gate fits any request shape.
- `refuse` (private): calls `refuseAntibot('human-challenge', request, response, 403, [...])`. The error envelope carries `ERROR_CODES.ANTIBOT_VERIFICATION_FAILED` and the translated message `generic.error-antibot-verification-failed`.

## Relationships
- `src/infrastructure/adapters/antibot-providers/index.ts`: supplies `isHumanChallengeEnabled` and `resolveHumanChallengeProvider`. The returned provider's `verify` does the actual token check.
- `src/infrastructure/http/middlewares/antibot-log.ts`: `refuseAntibot` writes the 403 error response and logs the refusal.
- `src/infrastructure/i18n/index.ts` (with `src/infrastructure/i18n/context.ts` alongside it): `t()` produces the localized refusal message.
- `src/modules/account/routes.ts` and `src/modules/account/rate-limits.ts`: these account-module files are related neighbors in the graph. The gate itself is described as mounted by `signup`, `reset` and `contact`.
- `tests/unit/infrastructure/http/middlewares/human-challenge.test.ts`: unit tests for this middleware.

## Notes
- The gate fails closed. A missing token, a non-`'ok'` verdict and a thrown or rejected `verify` all produce the same 403 refusal.
- The `.catch` also covers an exception thrown inside the `.then` callback.
- `provider` is resolved before the token check, so a missing token still triggers provider resolution when the gate is enabled.
- The refusal is always the same generic 403 and does not tell the caller why verification failed.
