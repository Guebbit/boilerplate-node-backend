---
source: shared/cases/outbox-backoff.cases.yaml
source_sha256: a3309ec76ddde7f812c3907979db928753b80cf11b1adefd38a402060a884b40
context_sha256: eed373c2e92829b3044356bf4ff334d0fe96adea861c42a1fbd27d589978f56f
generated_at: 2026-12-14T07:29:13.759197+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/outbox-backoff.cases.yaml

## Purpose
Language-neutral table of test cases for the outbox retry backoff: how many milliseconds to wait after the Nth failed dispatch. The schedule is a 5 s base delay that doubles with each failure, capped at 1 hour, with no jitter. Implementations can load these cases to check they agree on the same schedule.

## Key elements
- `cases` – a list of entries, each with:
  - `name` – a human-readable description of the case.
  - `failedAttempts` – the number of failed dispatches so far (1-based).
  - `delayMs` – the expected wait in milliseconds.
- Covered points:
  - Attempts 1, 2 and 3 give 5000, 10000 and 20000 ms.
  - Attempt 10 gives 2,560,000 ms, still under the cap.
  - Attempt 11 would be 5,120,000 ms and is clamped to 3,600,000 ms (1 h).
  - Attempt 100 stays at the cap.
  - Attempt 2000 is an exponent large enough to overflow a float, and it must still return the cap.

## Relationships
The neighbor `shared/contracts/asyncapi.domain-events.yaml` is the domain-event contract. This file doesn't reference it directly. The two are linked only through the dependency graph. The cases here cover retry timing, not event shapes.

## Notes
- `failedAttempts` is 1-based. The formula implied by the cases is `5000 * 2^(n-1)`, clamped to 3,600,000.
- The huge-attempt case (2000) means implementations must guard against overflow when computing the exponent. A naive `pow` that returns infinity or NaN would fail this case.
- The schedule has no jitter, so the expected values are deterministic and can be compared exactly.
