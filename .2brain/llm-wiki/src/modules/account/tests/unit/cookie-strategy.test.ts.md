---
source: src/modules/account/tests/unit/cookie-strategy.test.ts
source_sha256: 67979a49841a4bacccd8eb47b5d400f97f7e8cc990bab6eec7c8145ce5612552
context_sha256: 93a9ea558b2a78619e4c02e75d9404391476bfa9b101ace8c70d295e3462dd76
generated_at: 2026-12-25T00:12:11.886301+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/cookie-strategy.test.ts

## Purpose
Unit tests for the `cookie` session-mode adapter (`src/modules/account/session/cookie-strategy.ts`). They cover which credential a request names, how a presented session id resolves, and where a newly minted id is handed back. The session store, account read, proof resolver and access roles are all mocked. Query behavior against a real store and over HTTP is left to `src/modules/account/tests/integration/session-modes.test.ts`.

## Key elements
- **Module mocks** (`jest.mock`):
  - `@modules/users/friends/account`: `findAuthenticatableById` and `touchLastActive` are replaced.
  - `@modules/account/repository`: every `sessionRepository` method used (`insert`, `findByHash`, `removeByHash`, `touch`, `familyActivity`, `touchFamily`, `removeFamily`, `listLive`) is replaced.
  - `@modules/account/session/auth-context`: only `resolveProof` remains.
  - `@modules/access`: `accessService.rolesOf` is replaced.
  - Each mock spreads the real module and overrides only these members.
- **Fixtures and helpers**:
  - `USER_ID`, `CUSTOMER` and `SOME_ID` (`ses_` plus 43 `a`s) are shared constants.
  - `sessions`, `users` and `proof` are the mocks typed through `asStub`.
  - `insertedRow()` returns the last row passed to `insert` and throws if there was none.
  - `liveRow(overrides)` builds a stored `cookie` row that is live for another hour.
- **`beforeEach`**: calls `jest.resetAllMocks()` and then re-seeds defaults. It uses `reset` rather than `clear` so a case's leftover resolutions can't leak into the next one. It sets `NODE_SESSION_TIME_SHORT=3600` and `NODE_SESSION_TIME_LONG=2592000` through `setEnvironment`.
- **`describe('credentialOf')`**:
  - A `ses_` bearer wins over a cookie.
  - The scheme is matched case-insensitively.
  - A bearer that isn't a session id (such as a JWT) falls back to the cookie.
  - A request with neither yields `undefined`.
- **`describe.each` over `resolveBearer` and `resolveCookie`**:
  - A malformed id is rejected as `malformed` without a lookup.
  - A JWT is treated as `revoked`, since it is a credential left over from a mode switch.
  - Lookup uses `hashToken(id)`, never the raw id.
  - A missing row is `revoked`.
  - A `jwt`-mode row is `revoked`.
  - An expired row is `expired`, with no proof check.
  - A live row's stored `authTime`, `amr` and `epoch` go to `resolveProof`, and the resulting context is returned as `ok`.
  - A row with no stored proof is passed as `{authTime: 0, amr: [], epoch: undefined}`.
  - A proof that resolves to `undefined` gives `ok: undefined` and no `touch`.
  - `touch` runs only when `lastUsedAt` is missing or more than 61s old.
  - `sessionClock` is `{lastActiveAt, startedAt}`. It is `now` when the stamp is written and the saved value otherwise. With `{ passive: true }` the saved value is kept and never stamped.
  - A failing `touch` doesn't stop the answer.
- **`describe('issue')`**: the visible cases check that an unknown account rejects with `User not found` and inserts no row. They also start a case for a first session on an armed account whose proof lacks the factor. The file is cut off at that case.

## Relationships
- Tests `cookieStrategy` from `src/modules/account/session/cookie-strategy.ts`, and imports `SecondFactorRequiredError` and `StaleProofError` from `src/modules/account/session/mint-guard.ts`.
- Mocks `resolveProof` from `src/modules/account/session/auth-context.ts`, which holds what a proof means and is shared with `jwt` mode.
- Mocks `sessionRepository` and uses the `NewSessionRow` type from `src/modules/account/repository.ts`.
- Mocks `accountUserService` (`src/modules/users/friends/account.ts`) and `accessService` (`src/modules/access/index.ts`).
- Uses the real `hashToken` from `src/infrastructure/security/hash-token.ts` to build and check digests.
- Uses `cookieSet`, `recordingResponse` and `requestWith` from `src/modules/account/tests/strategy-doubles.ts` to build fake requests and record responses.
- Uses `asStub` from `tests/support/stub.ts`, `setEnvironment` from `tests/support/environment.ts`, and `RememberTier` from `src/types/index.ts`.

## Notes
- The mocks keep the real module via `jest.requireActual` and override only the members under test.
- Expiry is checked on the row itself, so a row past `expiresAt` reads as `expired` even before the TTL monitor deletes it.
