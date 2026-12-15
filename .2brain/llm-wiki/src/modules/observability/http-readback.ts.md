---
source: src/modules/observability/http-readback.ts
source_sha256: 75dcb9713a2fee4870859341015f6d07298e9c36c1228e378ff04975cd05ea6a
context_sha256: 7bc67b27f70d4f83eb482a9f3b8f44072a74305c62f302e22f25d704f0f018ec
generated_at: 2026-12-14T12:08:55.163209+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/http-readback.ts

## Purpose
Converts the shared HTTP Prometheus metrics (request counter, error counter, duration histogram from `infrastructure/observability/metrics-http`) into the numbers published by `GET /observability/metrics/overview` and the SSE stream. It produces overall totals, summed across all method/route series, and approximate p50/p95 latency in milliseconds.

## Key elements
- **`sumMetricValues(values)`** — Sums the `value` field across a prom-client `get()` result, which has one entry per label combination. Exported for reuse.
- **`percentileFromHistogramBuckets(buckets, totalCount, percentile)`** — Exported. Walks ascending cumulative buckets and returns the first boundary whose cumulative count reaches `totalCount * percentile`. It returns `0` when there is no data. If the target rank falls past the last finite bucket (in `+Inf`), it returns the highest finite bound.
- **`getHttpRequestCounters()`** — Reads the request and error counters in parallel (`Promise.all`). Resolves to `{ totalRequests, totalErrors }`.
- **`getLatencyPercentiles()`** — Reads the duration histogram and resolves to `{ p50, p95 }` in ms.
- **`aggregateLatencyBuckets` (internal)** — Collapses histogram rows into a sorted list of `{ upperBound, cumulativeCount }` buckets plus `totalCount`:
  - It skips `_sum` and `_count` rows and rows with no `le` label.
  - It takes `totalCount` from the `+Inf` bucket.
  - It sums across series and converts `le` from seconds to milliseconds.

## Relationships
- Imports `httpRequestsTotal`, `httpRequestErrorsTotal` and `httpRequestDuration` from `src/infrastructure/observability/metrics-http.ts`. It is the read side for those metrics.
- `src/modules/observability/controllers/get-observability-metrics-overview.ts` uses `sumMetricValues` to total several counters of its own. Per the module doc, the `GET /observability/metrics/overview` endpoint publishes these readings.
- `src/modules/observability/services/stream.ts` is a graph neighbor; per the module doc, the SSE stream publishes these numbers.
- `src/modules/observability/tests/unit/http-readback.test.ts` is the unit test for this file.

## Notes
- Percentiles are **bucket boundaries**, not interpolated values, so they over-estimate. A true 60ms p95 reports as 100ms. This differs from Prometheus `histogram_quantile`.
- Values cover the **whole process lifetime**, not a recent window, so spikes get diluted. For windowed values, query the scraped histogram with `histogram_quantile`.
- The module relies on histogram buckets being cumulative and sorted ascending.
- A fresh process reports `0` for percentiles, not `NaN`.
- Bucket boundaries are converted from seconds to ms by multiplying `le` by 1000.
