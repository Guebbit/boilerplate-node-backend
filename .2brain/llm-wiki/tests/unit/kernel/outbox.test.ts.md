---
source: tests/unit/kernel/outbox.test.ts
source_sha256: 515f6ee9d4adeb21e1718f4406fa08f5d30dd8835f52d6bc15985b7e14294bfb
context_sha256: 5f6a239f779828ce0a40cfc524fa4c891a2d82b7db91c8473ed80a18492f2dc6
generated_at: 2026-12-14T14:01:00.654016+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/outbox.test.ts

## Purpose
Unit tests for `outboxBackoffMs`, the retry-delay function of the kernel outbox. They pin down the retry schedule: doubling from 5 seconds, capped at one hour.

## Key elements
- `describe('outboxBackoffMs')`: the only suite in the file.
- Parameterized `it.each` test: checks the delay for a given failure count.
  - 1 failure → 5,000 ms
  - 2 failures → 10,000 ms
  - 3 failures → 20,000 ms
  - 8 failures → 640,000 ms
  - 10 failures → 2,560,000 ms
- Cap test: 11 failures and 500 failures both return 3,600,000 ms (one hour).

## Relationships
- Imports `outboxBackoffMs` from `@kernel/outbox` (`src/kernel/outbox.ts`) and tests it directly. It uses no mocks or other collaborators.

## Notes
- The argument is a failure count that starts at 1. The tests don't cover 0 or negative values.
- The cap starts at 11 failures, since 10 failures gives 2,560,000 ms and doubling that would pass an hour. The 500 case checks that large counts still return the capped value.
