---
source: tests/support/replay.ts
source_sha256: 006389493e2c0994f66a7fc843d7288495d49e7647de7a7ec499a01de771db83
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T06:44:46.957555+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/replay.ts

## Purpose
Test helper that sends the same keyed (idempotent) request twice, simulating a client retrying after a lost response. Per the module comment, the ledger marks an attempt done without being awaited, so a retry landing in that gap can get a 409 while the first attempt is "still running". The helper repeats the retry until that clears.

## Key elements
- `sendTwice(send)`: takes a callback that performs one supertest attempt. The callback must carry the same `Idempotency-Key` and body every time. It returns `Promise<{ first: Response; retry: Response }>`.
  - It awaits the first send.
  - It sends the retry. While the retry status is 409, it waits 25 ms and sends again, up to 40 extra attempts.
  - It returns both responses in order.

## Relationships
No graph neighbors. The only dependency is the `Response` type from `supertest`, imported as a type.

## Notes
- If the retry is still 409 after the 40 polls (about 1 second of waiting), the 409 response is returned as `retry`. The helper doesn't throw, so the calling test has to assert on it.
- The first response is never retried, even if it is a 409.
- `send` is typed as `PromiseLike<Response>`, so a bare supertest request chain can be passed in.
