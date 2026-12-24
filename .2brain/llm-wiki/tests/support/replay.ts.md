---
source: tests/support/replay.ts
source_sha256: 006389493e2c0994f66a7fc843d7288495d49e7647de7a7ec499a01de771db83
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:38:50.842535+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/replay.ts

## Purpose
Test helper that sends the same keyed (idempotency) request twice, simulating a client retrying after a lost response. The ledger marks an attempt done without being awaited, so a retry arriving in that gap can get a 409 while the first attempt is "still running". The helper keeps resending until that clears.

## Key elements
- `sendTwice(send)`: async function taking `send`, a callback that performs one attempt and returns a `PromiseLike<Response>` (supertest `Response`). The callback must carry the same `Idempotency-Key` and body every time. Resolves to `{ first, retry }`, both responses in order.
  - It awaits one `send()` for `first`, then a second `send()` for `retry`.
  - While `retry.status === 409`, it waits 25 ms and sends again, up to 40 extra attempts. That is roughly 1 second of polling.

## Relationships
No graph neighbors. The only import is the `Response` type from `supertest`. The file is self-contained and takes the request function from the caller.

## Notes
- If the retry is still 409 after the 40 re-sends, the last 409 is returned as `retry`. It does not throw, so the calling test has to assert on the status.
- Only 409 triggers a re-send. Any other status ends the loop immediately.
- The first request is never retried or checked.
