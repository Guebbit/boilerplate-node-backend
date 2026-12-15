---
source: src/modules/account/tests/unit/family-liveness.test.ts
source_sha256: 7bbaaef83847f0da95ce06f9ff656aba1d52a8d006400e7a5777f9418a4cdb77
context_sha256: 6351cdef963681f3a371b8873fe298921bc76e87cdc2b3bfe8fc1364e986c42e
generated_at: 2026-12-14T11:39:47.675444+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/family-liveness.test.ts

## Purpose
Unit tests for `resolveInLiveFamily` (`src/modules/account/session/family-liveness.ts`). They cover the liveness decision for a session family: revoked when no live row exists, ended for staff who are idle too long or past the lifetime cap, and otherwise counted as activity unless the request is passive. The session store is replaced with mocks. What the store's queries actually select is left to the integration suite.

## Key elements
- **Module mock of `@modules/account/repository`**: keeps the real exports but replaces `sessionRepository.familyActivity`, `touchFamily` and `removeFamily` with `jest.fn()`.
- **`store`**: the three doubles, typed through `asStub`.
- **`CUSTOMER` / `STAFF`**: callers that differ by `roles.tenant`. `CUSTOMER` has `null` and `STAFF` has `'editor'`.
- **`ago(seconds)`**: builds a past `Date`.
- **`resolve(caller, passive?)`**: calls `resolveInLiveFamily('u1', 'f1', 'jwt', loader, { passive })`.
- **`clockOf`**: pulls `ok.sessionClock` out of a result.
- **`beforeEach`**: resets all mocks, sets `NODE_SESSION_IDLE_TIME_STAFF=1800`, and makes `touchFamily` resolve `true` and `removeFamily` resolve `1`.

Behaviors covered:
- No live row gives `{ miss: 'revoked' }`.
- A staff family idle past 1800s gives `{ miss: 'idle' }` and calls `removeFamily('u1','f1')`.
- A staff family started more than 86,400s ago gives `{ miss: 'expired' }` and is removed, even if it is busy.
- A busy staff family inside the cap is `ok`. Setting `NODE_SESSION_LIFETIME_STAFF=0` turns the cap off.
- A customer family is never ended for age or idleness, and `removeFamily` is not called.
- `touchFamily` runs when the family was never stamped or was stamped more than a minute ago. It does not run when the stamp is within the minute, or when the request is passive.
- A rejected `touchFamily` still returns `ok`.
- Session clock: `lastActiveAt` is "now" when this request writes the stamp, and `startedAt` is preserved. A fresh saved stamp is kept as is, and so is the saved stamp for a passive request, even a stale one.

## Relationships
- Tests `src/modules/account/session/family-liveness.ts` directly.
- Imports the real `src/modules/account/repository.ts` as the base of its mock and overrides only three `sessionRepository` methods.
- Uses `asStub` from `tests/support/stub.ts` and `setEnvironment` from `tests/support/environment.ts`.
- The integration tests in the account, api-keys and users modules (`revocation-causes`, `session-epoch`, `session-modes`, `api-keys`, `outcomes`, `session-epoch-lifecycle`) are neighbors in the graph. This file does not call them. It covers the decision logic that they exercise against a real store.

## Notes
- The mock factory sits before the imports of the module under test, so the mock is in place when they load.
- The 86,400s staff lifetime cap is not set in `beforeEach`, so the "expired" case relies on the module's default. Only the idle limit is set explicitly.
- Stamp throttling is one minute. The tests use a `stampedAt` of 10s (skipped) against 90s and 120s (written or not, depending on passivity).
- `jest.resetAllMocks()` clears the `touchFamily` and `removeFamily` defaults, so `beforeEach` sets them again.
