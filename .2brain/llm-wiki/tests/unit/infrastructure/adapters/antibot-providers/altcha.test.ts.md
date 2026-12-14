---
source: tests/unit/infrastructure/adapters/antibot-providers/altcha.test.ts
source_sha256: f88b104abaa141d482c5ab6675bef4ba60dc6f4364a2c34c81ce8e6a8edf1253
context_sha256: 14b25e1094e5e7db4d75937f57a50cf551290a8a6185ecb8cc3d4e28179d4d95
generated_at: 2026-12-14T08:56:16.862108+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/antibot-providers/altcha.test.ts

## Purpose
Unit tests for the self-hosted ALTCHA antibot provider and its single-use record store. The provider tests act as a browser would: fetch a challenge, solve it with `altcha-lib`'s own solver, and submit the payload. They also cover the key refusal paths: a solution replayed, and a payload that was never signed by this server.

## Key elements
- **`beforeEach`**: sets `NODE_ANTIBOT_ALTCHA_SECRET` and a small `NODE_ANTIBOT_ALTCHA_COST` of `'500'` (production default is 100_000) via `setEnvironment`.
- **`solvedPayload()`**: helper that calls `altchaProvider.issueChallenge()`, solves it with `solveChallenge` and `deriveKey` (PBKDF2), and returns `btoa(JSON.stringify({ challenge, solution }))`, which is what a widget sends back.
- **`describe('the altcha provider')`**:
  - `publicParameters` echoes the caller's challenge URL.
  - `issueChallenge` returns a signed challenge with cost 500 and algorithm `PBKDF2/SHA-256`.
  - `verify` returns `'ok'` for a solved challenge and `'refused'` for a replay.
  - Replays are refused both before the spent record is swept (4 min, using fake timers) and after the challenge has expired (11 min).
  - Two concurrent `verify` calls on the same payload give exactly one `'ok'` and one `'refused'`.
  - `'refused'` is returned for a payload signed with a different secret, for a missing secret (no throw), and for a payload with no challenge id (nonce deleted).
  - A forged signature, or an unsigned server-style payload, records nothing. The genuine payload still verifies afterward, and `isSpent('unsigned-server-id')` is `false`.
- **`describe('the single-use record')`**: tests `claim` and `isSpent` from `altcha-store`:
  - An id can be claimed once, then reads as spent.
  - An id over 256 characters is treated as spent and can never be claimed.
  - Records expire after about 10 minutes and are swept from the front.

## Relationships
- Tests `altchaProvider` (`publicParameters`, `issueChallenge`, `verify`) from `src/infrastructure/adapters/antibot-providers/altcha.ts`.
- Tests `claim` and `isSpent` from `src/infrastructure/adapters/antibot-providers/altcha-store.ts`.
- Imports `setEnvironment` from `@tests/environment` (`tests/support/environment.ts`) to set and unset env vars per test.
- `scripts/contracts/shared-rules-render.ts` is a graph neighbor, but this file shows no direct interaction with it.

## Notes
- The store is shared module state across tests. The fake-timer cases start at `Date.now()` so earlier records don't appear to be "from the future".
- Timer-based cases restore real timers in a `finally` block.
- The forged-signature test reuses the same challenge id as the genuine payload. It verifies that the signature is checked before the id is claimed.
