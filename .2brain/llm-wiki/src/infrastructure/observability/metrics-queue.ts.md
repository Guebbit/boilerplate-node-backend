---
source: src/infrastructure/observability/metrics-queue.ts
source_sha256: d1094215636582fe8ccd5e220b538c79d03976a1dd490059b8eb5bde760a82c1
context_sha256: 971ce1a62849b6b2546d91b78accff4ead50b5b868f97bc6b77b1c9c7965f19b
generated_at: 2026-12-14T10:50:09.230624+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-queue.ts

## Purpose
Defines the Prometheus metrics for the job queue: a counter for jobs parked in a dead-letter queue, and two gauges over the durable fallback ("held jobs") queue. They make otherwise invisible conditions alertable: a parked job is otherwise seen only in a log line, and a held job has no TTL, so only an alert reveals that nothing is draining it. All metrics register on the shared `metricsRegistry`.

## Key elements
- `queueJobsDeadLetteredTotal` — `Counter` of jobs parked in `<queue>.dead`. Causes are a permanent rejection (malformed, contract-invalid, handler-refused) or a thrown error that exhausted every retry. A rate above zero is the alert signal. Label cardinality is bounded because queue names come from `WORKER_CHANNELS`, not request data.
- `HeldJobsSummary` — interface `{ channel, count, oldestCreatedAt }`, one entry per channel that has a held job.
- `setHeldJobsReader(reader)` — registers the async function the gauges call at scrape time. It is called once by the owner of the `jobs` collection.
- `queueHeldJobsGauge` — `Gauge` of how many jobs wait in the fallback queue, per `channel`. A channel with none is absent.
- `queueHeldJobsOldestAgeGauge` — `Gauge` of the age in seconds of the oldest held job per channel, clamped at 0 or above. Above 15 minutes triggers the `HeldJobsStuck` alert.
- `withHeldJobs` (internal) — shared helper for both gauges' `collect()`. It calls the reader and applies the result to the gauge.

Metric names and config come from `infrastructureMetricData` (`metrics.generated`) through `counterConfig` and `gaugeConfig` (`metric-config.ts`).

## Relationships
- `src/infrastructure/observability/metrics-registry.ts` — supplies `metricsRegistry`, which all three metrics register against.
- `src/infrastructure/observability/metric-config.ts` — supplies `counterConfig` and `gaugeConfig`, which build the metric definitions.
- `src/infrastructure/adapters/logger.ts` — its `logger` is used to emit the warning `'Metrics gauge read failed'` when a held-jobs read fails.
- `src/infrastructure/persistence/job-store.ts` — per the module comments, this owns the `jobs` collection and is the intended caller of `setHeldJobsReader`. The dependency is inverted because observability sits below persistence and may not import it.
- `src/infrastructure/adapters/queue.ts`, `src/infrastructure/adapters/job-drain.ts` — the other neighbors in the dependency graph. They are probably where the dead-letter counter is incremented and the held jobs are drained, but this file does not show it.
- Tests: `tests/integration/job-drain.test.ts`, `tests/integration/job-store.test.ts` and `tests/unit/infrastructure/adapters/queue.test.ts` are related in the graph. This file does not show what they assert.

## Notes
- The gauges skip silently, rather than reporting zero, when no reader is registered or when `mongoose.connection.readyState` is not connected. This keeps scrapes fast and matches the outbox gauge's rule.
- If the reader throws or rejects, the error is logged as a warning and the scrape still succeeds. Because `this.reset()` runs only inside `apply`, a failed read leaves the gauge with its previous values.
- Both gauges call `reset()` before setting values, so channels with no held jobs disappear from the output.
- Each gauge triggers its own reader call per scrape. They do not share a result.
