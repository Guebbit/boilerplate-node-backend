---
source: src/modules/account/tests/unit/epoch.test.ts
source_sha256: 7708b825aa69074cb741a9904b8c6f79b34ad1da08fb2b96414d88875d1b96f3
context_sha256: 40cf9b4c193d1288c3a82eda389d61942ee0f190a04481adee1f73da9bcc70eb
generated_at: 2026-12-25T00:12:47.275745+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/epoch.test.ts

## Purpose
Unit tests for the epoch rule in `domain/epoch`. The rule decides whether a session, personal token or shop key is still valid, based on an account's `tokensValidAfter` moment. The module doc says the session resolver, the refresh path and the mint share `sessionEnded`. `madeByEndedSession` covers personal tokens and shop keys.

## Key elements
- **`epochOf` tests**: an account with no `tokensValidAfter` has epoch `0`. Otherwise the epoch is the stored date in milliseconds.
- **`sessionEnded` tests**:
  - A session whose mark equals the account epoch is kept, including mark `0` on an account with no epoch.
  - A mark older than the epoch ends the session.
  - A mark newer than the epoch also ends it, so lowering the epoch revives nothing.
  - A session with no mark (`undefined`) always ends, even when the account epoch never moved.
- **`madeByEndedSession` tests** (using an `endedAt` date of 5000 ms):
  - A credential made under an earlier epoch (4999 or 0) is taken.
  - A credential made at or after the event (5000 or 5001) is spared, so a redelivery leaves a new login alone.
  - A credential with no mark (`undefined`) is taken.

## Relationships
- Imports `epochOf`, `madeByEndedSession` and `sessionEnded` from `src/modules/account/domain/epoch.ts`. That is the only module under test, and the tests are pure with no I/O or mocks.

## Notes
- `sessionEnded` requires an exact match with the epoch. A mark above the epoch does not count as valid.
- `madeByEndedSession` is asymmetric. Only credentials made before the event are taken, and a mark equal to or later than the event is spared.
