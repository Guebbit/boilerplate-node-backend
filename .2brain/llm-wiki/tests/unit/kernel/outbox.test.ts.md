---
source: tests/unit/kernel/outbox.test.ts
source_sha256: 515f6ee9d4adeb21e1718f4406fa08f5d30dd8835f52d6bc15985b7e14294bfb
context_sha256: 5f6a239f779828ce0a40cfc524fa4c891a2d82b7db91c8473ed80a18492f2dc6
generated_at: 2026-12-14T09:16:36.115364+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/outbox.test.ts

## Purpose
Unit tests for `outboxBackoffMs`, which defines the outbox's retry schedule. The tests pin the schedule: doubling from 5 seconds, capped at one hour.

## Key elements
- `describe('outboxBackoffMs')`: the only suite in the file.
- Parameterized `it.each` test: checks the wait for a given failure count.
  - 1 failure → 5,000 ms
  - 2 → 10,000 ms
  - 3 → 20,000 ms
  - 8 → 640,000 ms
  - 10 → 2,560,000 ms
- "never waits longer than an hour" test: 11 failures and 500 failures both return 3,600,000 ms, the cap.

## Relationships
- Imports `outboxBackoffMs` from `@kernel/outbox`, which resolves to `src/kernel/outbox.ts`. That is the only code under test. The test file has no other dependencies.

## Notes
- The expected values follow `5000 * 2^(failures - 1)` until the cap applies. 10 failures gives 2,560,000 ms, and 11 would give 5,120,000 ms, so the cap is first hit at 11 failures.
- The tests only exercise failure counts of 1 and above. The behavior for 0 or negative counts is not covered.
