---
source: tests/unit/infrastructure/adapters/antibot-providers/altcha.test.ts
source_sha256: 82d071e48c8772529e0cb7eccaca7d354afcbeb517a890e3de3d1b887e679b7b
context_sha256: 14b25e1094e5e7db4d75937f57a50cf551290a8a6185ecb8cc3d4e28179d4d95
generated_at: 2026-12-24T23:39:51.644513+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/antibot-providers/altcha.test.ts

## Purpose
Unit tests for the self-hosted ALTCHA antibot provider and its single-use record. The provider tests act like a browser. They fetch a challenge, solve it with `altcha-lib`'s own solver, and hand the payload back. They also cover two refusals: a solution spent twice, and a payload signed by nobody.

## Key elements
- **`beforeEach`**: calls `setEnvironment` to set `NODE_ANTIBOT_ALTCHA_SECRET` and a low `NODE_ANTIBOT_ALTCHA_COST` of `500`. The comment says production defaults to `100_000`.
- **`solvedPayload()`**: helper that calls `altchaProvider.issueChallenge!()` and solves it with `solveChallenge` and the PBKDF2 `deriveKey`. It returns `btoa(JSON.stringify({ challenge, solution }))`, which is what a widget sends back.
- **`describe('the altcha provider')`**:
  - `publicParameters` echoes the caller's challenge URL.
  - `issueChallenge` returns a signed challenge with cost 500 and algorithm `PBKDF2/SHA-256`.
  - `verify` returns `'ok'` for a genuinely solved challenge.
  - A replay is refused both while the challenge is still valid (the spent record refuses it) and after its 10-minute expiry (the challenge's own expiry refuses it). This test uses fake timers at +4 and +11 minutes.
  - Two concurrent `verify` calls on one payload give exactly one `'ok'` and one `'refused'`.
  - A payload signed with a different secret is refused.
  - A missing secret gives `'refused'` rather than a throw.
  - A forged signature records nothing, so the genuine payload still verifies afterwards.
  - An unsigned server-style payload is refused and `isSpent('unsigned-server-id')` stays `false`.
  - A payload with no nonce (no challenge id) is refused.
- **`describe('the single-use record')`**, which tests `claim` and `isSpent` directly:
  - An id can be claimed once, then reports as spent, and a second `claim` returns `false`.
  - An id of 257 characters counts as spent and can never be claimed.
  - After 11 minutes an old record is released while a newer one stays spent ("sweeping from the front").

## Relationships
- Tests `altchaProvider` from `src/infrastructure/adapters/antibot-providers/altcha.ts` (`publicParameters`, `issueChallenge`, `verify`).
- Tests `claim` and `isSpent` from `altcha-store.ts` directly, and uses `isSpent` to check that forged payloads leave no record.
- Uses `setEnvironment` from `tests/support/environment.ts`, imported as `@tests/environment`, to control the secret and cost per test.
- `scripts/contracts/shared-rules-render.ts` is a graph neighbor, but this file has no visible interaction with it.

## Notes
- The fake-timer tests start from `Date.now()` rather than a fixed date. This keeps records left by earlier tests from looking like they come "from the future".
- Fake timers are always reset in `finally` blocks.
- The store is not reset between tests, so ids persist across cases. Tests rely on unique ids and unique challenges.
- The forged-signature test relies on the forged payload sharing a challenge id with the real one. This proves the signature is checked before any claim is made.
