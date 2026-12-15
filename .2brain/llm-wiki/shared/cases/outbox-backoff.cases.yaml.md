---
source: shared/cases/outbox-backoff.cases.yaml
source_sha256: a3309ec76ddde7f812c3907979db928753b80cf11b1adefd38a402060a884b40
context_sha256: f2d9702680669be13175c07f5ab3ff9d994549305f71f1bf8e2e01ea001d7037
generated_at: 2026-12-14T10:18:57.150021+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/outbox-backoff.cases.yaml

## Purpose
A table of test cases for the outbox retry backoff. Each case gives a 1-based `failedAttempts` count and the expected `delayMs`, the milliseconds to wait after that many failed dispatches. The delay starts at 5 s, doubles on each failure, is capped at 1 h, and has no jitter. The file is data only, so any implementation can be checked against the same expectations.

## Key elements
- `cases`: the top-level list. Each entry has `name`, `failedAttempts` and `delayMs`.
- Doubling cases: attempts 1, 2 and 3 expect 5000, 10000 and 20000 ms.
- Last uncapped case: attempt 10 expects 2,560,000 ms.
- Cap boundary: attempt 11 would be 5,120,000 ms but is clamped to 3,600,000 ms (1 h).
- Saturation: attempt 100 stays at the cap.
- Overflow: attempt 2000 uses an exponent large enough to overflow a float and must still return the cap of 3,600,000 ms.

## Relationships
- `shared/rules/outbox.yaml` is the neighboring rules file for the outbox. These cases are the backoff examples that go with it. The file content does not show how the two are linked, such as whether the rules file references this one or is validated by it.

## Notes
- `failedAttempts` is 1-based. Attempt 1 gets the base delay, not a doubled one.
- The overflow case (2000) means implementations cannot compute `5000 * 2^(n-1)` naively and then clamp. They have to avoid or handle overflow.
- Expected delays are deterministic because there is no jitter.
