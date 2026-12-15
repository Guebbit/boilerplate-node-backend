---
source: src/modules/account/tests/unit/breached-passwords.test.ts
source_sha256: 56d9cdfa91231329dac898e585c56966d048c2d425e2136a544ee943901b8ae8
context_sha256: bed78825cd5a04a05ab3ffa42b5e1dfc440efb121d9e8eb3e34cfa0cb33e295e
generated_at: 2026-12-14T11:38:27.994024+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/breached-passwords.test.ts

## Purpose
Unit tests for the breached-password checks. They cover rung 1 (the bundled list), rung 2 (the HIBP range API, with `fetch` faked throughout, as in `oauth-github.test.ts` and `oauth-google.test.ts`), and `assertPasswordNotBreached`, which combines both rungs.

## Key elements
- **`IN_LIST_PASSWORD`** (`'Password1!'`): a password in the committed list. The list is refreshed by `src/modules/account/scripts/refresh-breached-passwords.ts`.
- **`NOT_IN_LIST_PASSWORD`**: a password within the length bounds that is not in the bundled list (about the top 20k entries).
- **`textResponse(body, ok)`**: builds a real `Response` with status 200, or 503 when `ok` is false. A real `Response` is used because the lookup reads the body through a stream with a byte cap.
- **`afterEach`**: calls `jest.restoreAllMocks()`.
- **`isInBundledBreachList` tests**:
  - A known password matches and an absent one misses.
  - The shared fixtures `PLAIN_PASSWORD`, `REPLACEMENT_PASSWORD`, `MINIMAL_PASSWORD` and `PASSPHRASE_PASSWORD` must not be on the list.
- **`checkHibpRange` tests**:
  - Only the first 5 hex characters of the uppercase SHA-1 hash are sent, in the URL `https://api.pwnedpasswords.com/range/<prefix>`.
  - A matching suffix returns `{ breached: true, count }`.
  - A matching suffix with count 0 (a padding line) is ignored.
  - The request is made with `redirect: 'error'`.
  - It fails open, returning `{ breached: false }`, when the body is over 1,048,576 bytes, when `fetch` rejects, or on a non-200 response.
- **`checkPasswordBreach` tests**:
  - Common passwords are flagged from the bundled list alone, with HIBP off.
  - A rung 1 hit does not call `fetch`.
  - `fetch` is not called when rung 2 is off.
  - A rung 1 miss falls through to HIBP when it is enabled.
- **`assertPasswordNotBreached` tests**:
  - A breached password returns `[{ code: 'VALIDATION_ERROR', message, details: { field: 'password' } }]`, and the error does not say which rung caught it.
  - An acceptable password returns `[]`.

## Relationships
- Imports `isInBundledBreachList`, `checkHibpRange`, `checkPasswordBreach` and `assertPasswordNotBreached` from `src/modules/account/services/breached-passwords/index.ts`, which is the code under test.
- Imports the shared password constants from `src/modules/users/tests/factories.ts` and checks that none of them collide with the bundled list.
- Uses `setEnvironment` from `tests/support/environment.ts` (imported as `@tests/environment`) to set `NODE_PASSWORD_BREACH_LIST` and `NODE_PASSWORD_BREACH_HIBP` to `'on'` or `'off'`.

## Notes
- The factory-fixture test exists because signup, change and reset paths call `assertPasswordNotBreached` before anything else. A fixture on the list would fail every test that signs up with it, and the failure would look like an unrelated 422.
- The test for the HIBP URL asserts that the hash remainder (everything after the 5-character prefix) is absent from the URL.
- The `assertPasswordNotBreached` breached case sets only `NODE_PASSWORD_BREACH_LIST` to `'on'`. It relies on the rung 1 hit and does not set the HIBP switch.
- A stray doc comment above `afterEach` ("The saved switches, restored after every case…") describes environment-switch restoration. The code beneath it only restores mocks.
