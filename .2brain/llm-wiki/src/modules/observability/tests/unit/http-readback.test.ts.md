---
source: src/modules/observability/tests/unit/http-readback.test.ts
source_sha256: 21d7cb8d78d9d42a33757011b661484255f2e90fbeaabc4d5fe5320a4554efe2
context_sha256: 7de36944a161fd585aa2557e820fbdbe35bb6ad28baeeafbd35e3d2344d52f54
generated_at: 2026-12-14T12:12:14.547678+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/tests/unit/http-readback.test.ts

## Purpose
Unit tests for the HTTP latency read-back helpers in `src/modules/observability/http-readback.ts`. They cover the pure histogram-percentile calculation and the end-to-end path that records a request metric and reads the percentile back.

## Key elements
- **`percentileFromHistogramBuckets` tests**
  - An empty bucket list with a total of 0 returns `0`.
  - Given cumulative buckets `{ upperBound, cumulativeCount }` and a total of 10, the function returns the `upperBound` of the first bucket whose cumulative count reaches the percentile threshold. The p50 case returns `25` and the p95 case returns `50`.
- **`getLatencyPercentiles` test**
  - Records a `GET /latency` 200 request with `durationMs: 40` through `recordRequestMetric`, then reads `p95` back.
  - It expects `50`. The 40 ms sample lands in the 0.05 s histogram bucket, so the p95 boundary reads back as 50 ms.

## Relationships
- Imports `getLatencyPercentiles` and `percentileFromHistogramBuckets` from `src/modules/observability/http-readback.ts`, which is the code under test.
- Imports `recordRequestMetric` from `src/infrastructure/observability/metrics-http.ts` (via the `@infrastructure` alias). The test uses it to populate the request-duration histogram that `getLatencyPercentiles` reads.

## Notes
- The underlying histogram is in seconds, but `getLatencyPercentiles` reports milliseconds. The last test guards that unit conversion.
- The `getLatencyPercentiles` test records a metric and reads from whatever metrics state is live. It has no reset or isolation step, so it depends on that shared state.
