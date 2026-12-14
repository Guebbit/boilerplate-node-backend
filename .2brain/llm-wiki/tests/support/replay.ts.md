---
source: tests/support/replay.ts
source_sha256: 006389493e2c0994f66a7fc843d7288495d49e7647de7a7ec499a01de771db83
context_sha256: 61a94339993135becf583171193d606f719b5866aaf42dd0fa3ea7450b48f7bf
generated_at: 2026-12-14T08:49:49.951713+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/replay.ts

## Purpose
Test helper that sends one idempotency-keyed request twice, mimicking a client that retries after losing the first answer. It also tolerates a race in the ledger: an attempt is marked done without being awaited, so a retry landing in that gap gets a 409 while the first attempt is "still running". The helper repeats the retry until that clears.

## Key elements
- `sendTwice(send)`: takes a function that performs one attempt and returns a supertest `Response` (as a `PromiseLike`). The function must carry the same `Idempotency-Key` and body on every call.
  - Awaits the first send, then sends the retry.
  - While the retry status is 409, it waits 25 ms and resends. It makes at most 40 re-sends, so the worst case is about 1 s of waiting.
  - Returns `{ first, retry }`, both full responses, in order.

## Relationships
- Used by `src/modules/notes/tests/contract/api.contract.test.ts`, which is the neighboring contract test for the notes API. That test is the only listed consumer of the helper.

## Notes
- Only a 409 triggers a re-send. Any other status is returned immediately.
- If the 409 persists after all re-sends, the last 409 response is returned as `retry`. The helper does not throw, so the caller must assert on it.
- The first response is never retried, even if it is a 409.
