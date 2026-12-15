---
source: tests/support/replay.ts
source_sha256: 006389493e2c0994f66a7fc843d7288495d49e7647de7a7ec499a01de771db83
context_sha256: 61a94339993135becf583171193d606f719b5866aaf42dd0fa3ea7450b48f7bf
generated_at: 2026-12-14T13:29:40.428648+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/replay.ts

## Purpose
Test helper that sends one keyed request twice, imitating a client that retries after a lost response. The idempotency ledger marks an attempt done without being awaited. A retry that arrives in that gap gets a 409 because the first attempt is "still running". The helper therefore resends until the 409 clears.

## Key elements
- `sendTwice(send)` is the only export. It takes a function that performs one attempt and returns a `PromiseLike<Response>` (a supertest `Response`). It returns `{ first, retry }`, which are the two responses in order.
  - It calls `send()` once for `first`.
  - It calls `send()` again for `retry`. While `retry.status === 409`, it waits 25 ms and sends again, up to 40 extra attempts, so it waits at most about 1 second.
  - After the loop it returns whatever the last retry produced. That may still be a 409 if the conflict never cleared.

## Relationships
- `src/modules/notes/tests/contract/api.contract.test.ts` is the listed neighbor, and it is the likely consumer. It would pass a `send` closure that issues the same request each time. The file content does not show this directly.

## Notes
- The caller must make every `send()` carry the same `Idempotency-Key` and the same body. Otherwise the retry is not a true replay.
- There is no throw on exhaustion. A persistent 409 is returned as the `retry` response, so the test has to assert on it.
