---
source: tests/support/race.ts
source_sha256: 310ad22390a1f7ea0445e5473fbf2fbca1bf28fc32a2ae4f3f21c4b3a77947f5
context_sha256: 8faafdd1154066bcbe13d98ffa7f96da3ff2e69add4744b66c786f5d4d61afca
generated_at: 2026-12-14T13:29:17.707283+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/race.ts

## Purpose
The concurrency harness for integration tests. It fires N identical requests at once and returns every outcome, so tests can assert that an operation still behaves correctly under contention. Mutation testing can't cover this because it runs one mutant against a serial suite.

## Key elements
- `RACE_SIZE`: default participant count. It comes from the `TEST_RACE_SIZE` knob (default 10, floor 2) via `countKnob`. The floor of 2 exists because a race of one passes by construction.
- `raceN(count, build)`: calls `build(index)` for each participant to create the requests, then runs them all through `Promise.allSettled`. Returns the settled results.
- `statuses(results)`: HTTP status of each participant, sorted ascending. A rejected participant reports as `0`.
- `countStatus(results, status)`: number of participants that answered with exactly that status.
- `expectNoServerErrors(results)`: asserts the baseline every race must meet, using Jest's global `expect`. There must be no 5xx, no 429 and no status `0`.

## Relationships
- `tests/support/knobs.ts`: provides `countKnob`, which reads `TEST_RACE_SIZE` for `RACE_SIZE`.
- `src/modules/account/tests/integration/auth-races.test.ts`, `src/modules/account/tests/integration/auth-storage.test.ts` and `tests/integration/concurrency/account-deletion-races.test.ts`: the race suites that use this harness.

## Notes
- It uses `Promise.allSettled`, never `Promise.all`. Losing participants are the expected outcome of a race, and `Promise.all` would discard their results.
- Requests must be built first and awaited second. supertest requests are thenables that start when awaited, so awaiting inside a loop would run them sequentially.
- `--runInBand` only serialises test files, not the requests inside one test, so those requests are still concurrent. Removing the flag would make tests flaky because the in-memory Mongo would be shared across workers. It would not make them more concurrent.
- The rate limiters are raised, not disabled. The header comment says `tests/support/setup-environment.ts` sets the credential budgets to 1000. A race cut short by a 429 would pass vacuously, so `expectNoServerErrors` rejects 429 explicitly.
- `RACE_SIZE` can only usefully be lowered. The raised limiters leave no lower ceiling to hit when going up.
- The 5xx check guards against races resolved by the process throwing instead of the database refusing the write. The comment cites teaching `databaseErrorInterpreter` about E11000 before closing the signup race.
