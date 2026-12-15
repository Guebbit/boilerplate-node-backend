---
source: tests/unit/infrastructure/adapters/antibot-providers/altcha.test.ts
source_sha256: f88b104abaa141d482c5ab6675bef4ba60dc6f4364a2c34c81ce8e6a8edf1253
context_sha256: 14b25e1094e5e7db4d75937f57a50cf551290a8a6185ecb8cc3d4e28179d4d95
generated_at: 2026-12-14T13:38:06.861917+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/antibot-providers/altcha.test.ts

## Purpose
Unit tests for the self-hosted ALTCHA antibot provider and its single-use store. They exercise the provider as a browser would: fetch a challenge, solve it with `altcha-lib`'s own solver, and submit the payload. They also cover the two main refusal cases: a solution that is spent twice, and a payload that no one at this server signed.

## Key elements
- **`beforeEach`**: sets `NODE_ANTIBOT_ALTCHA_SECRET` to a fixed value and `NODE_ANTIBOT_ALTCHA_COST` to `500`. The cost is low so solving stays fast. The comment says production defaults to 100_000.
- **`solvedPayload()`**: helper that calls `altchaProvider.issueChallenge()`, solves it with `solveChallenge` and the PBKDF2 `deriveKey`, and returns `btoa(JSON.stringify({ challenge, solution }))`, which is what the widget sends back.
- **`describe('the altcha provider')`**: covers these cases:
  - `publicParameters` echoes back the caller's challenge URL.
  - An issued challenge has a signature, cost 500 and algorithm `PBKDF2/SHA-256`.
  - A solved challenge verifies as `'ok'`.
  - A replay returns `'refused'`.
  - Replays at +4 minutes (the spent record still exists) and +11 minutes (the record is swept and the challenge has expired) are both refused. This case uses fake timers.
  - Two concurrent `verify` calls on the same payload give exactly one `'ok'` and one `'refused'`.
  - A payload signed with a different secret is refused.
  - A missing secret gives `'refused'` rather than a throw.
  - A forged signature is refused and records nothing, so the genuine payload then still verifies.
  - An unsigned server-style payload is refused, and `isSpent` for its id stays `false`.
  - A payload with no nonce, and so no challenge id, is refused.
- **`describe('the single-use record')`**: tests `claim` and `isSpent` directly:
  - An id is claimable once and then reported spent.
  - An id longer than 256 characters is treated as spent and never claimed.
  - Records expire after their time is up and are swept from the front. A record claimed at the start is gone after 11 minutes, while a newer one stays.

## Relationships
- `src/infrastructure/adapters/antibot-providers/altcha.ts`: provides `altchaProvider`, with `issueChallenge`, `verify` and `publicParameters`, which this file tests.
- `src/infrastructure/adapters/antibot-providers/altcha-store.ts`: provides `claim` and `isSpent`, which are tested directly and also used to check that forged payloads leave no record.
- `tests/support/environment.ts`: supplies `setEnvironment`, imported through the `@tests/environment` alias, which sets and unsets the secret and cost environment variables.
- `scripts/contracts/shared-rules-render.ts`: appears as a graph neighbor, but the test file does not reference it.

## Notes
- The fake-timer tests start at `Date.now()` rather than a fixed date, so records left by earlier cases don't look like they come from the future. They restore real timers in `finally`.
- Store state persists across tests in the file, so tests use distinct ids such as `store-id-1`, `store-id-old` and `store-id-new`.
- The forged-signature test reuses the genuine challenge id on purpose. If a claim were made before the signature check, the later genuine verify would fail.
- The test relies on `altchaProvider.issueChallenge` being optional on the provider type and uses a non-null assertion (`!`) to call it.
