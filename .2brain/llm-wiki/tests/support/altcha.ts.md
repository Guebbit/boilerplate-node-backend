---
source: tests/support/altcha.ts
source_sha256: d283b463bd2c3bfe6f3e6e52bd4a3bd71d65d8bb963ecb3adb81be2efde36c39
context_sha256: 67aff0447430897fa9abf47ab3aeccc3dd96e49680929b71b0cf7845069829fa
generated_at: 2026-12-14T13:22:45.868477+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/altcha.ts

## Purpose
Test helper that enables the self-hosted ALTCHA human check and solves its challenge the way a browser widget would: fetch a challenge, do the proof-of-work, and return the answer as the header a guarded call reads. It lets integration tests pass antibot-protected endpoints.

## Key elements
- `useAltcha()`: Sets environment overrides `NODE_ANTIBOT_PROVIDER=altcha`, a fixed test signing secret (`NODE_ANTIBOT_ALTCHA_SECRET`), and `NODE_ANTIBOT_ALTCHA_COST=500`, a cost low enough to solve in milliseconds.
- `solvedChallenge()`: Async. Calls `GET /antibot/challenge` through `api()`, parses the body with `GetAntibotChallenge200Response`, and solves it with `solveChallenge` from `altcha-lib` using the PBKDF2 `deriveKey`. It returns `{ 'antibot-challenge-token': btoa(JSON.stringify({ challenge, solution })) }`.
- `CHALLENGE_HEADER` (private): The header name, `antibot-challenge-token`.

## Relationships
- `./http`: Supplies `api()`, used to request the challenge.
- `./body-of`: `bodyOf` validates the challenge response against the generated `GetAntibotChallenge200Response` Zod schema.
- `./environment`: `setEnvironment` applies the antibot overrides.
- `tests/integration/journeys/an-accounts-whole-security-life.test.ts` is a graph neighbor. It is presumably a consumer of these helpers, but the file content doesn't show it.
- `tests/support/api.ts` and `scripts/contracts/shared-rules-render.ts` are graph neighbors with no direct interaction visible in this file.

## Notes
- Call `useAltcha()` in `beforeEach`, because environment overrides reset per test case.
- A solution is good for one call. Call `solvedChallenge()` again for each guarded request.
