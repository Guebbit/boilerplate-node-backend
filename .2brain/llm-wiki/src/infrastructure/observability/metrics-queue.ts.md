---
source: src/infrastructure/observability/metrics-queue.ts
source_sha256: d1094215636582fe8ccd5e220b538c79d03976a1dd490059b8eb5bde760a82c1
context_sha256: 971ce1a62849b6b2546d91b78accff4ead50b5b868f97bc6b77b1c9c7965f19b
generated_at: 2026-12-14T07:58:49.803651+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-queue.ts

## Purpose
Defines the Prometheus metrics for the job queue: a counter for jobs parked in a dead-letter queue, and two gauges over the durable fallback ("held jobs") queue. Together they make parked or stuck jobs visible. Otherwise they would show up only in a log line, or not at all, because held jobs have no TTL. All metrics register against the shared `metricsRegistry`.

## Key elements
- `queueJobsDeadLetteredTotal`: a `Counter` for jobs parked in `<queue>.dead`. A job lands there after a permanent rejection or after exhausting retries. A rate above zero is the alert signal. Queue names are bounded because they come from `WORKER_CHANNELS`.
- `HeldJobsSummary`: an interface with `channel`, `count` and `oldestCreatedAt`, giving one summary per channel that has a held job.
- `setHeldJobsReader(reader)`: registers the async reader that supplies `HeldJobsSummary[]` at scrape time. It is stored in a module-level variable.
- `withHeldJobs(name, apply)`: an internal helper used by both gauges' `collect()`. It does nothing if no reader is set or if the Mongoose connection is not `connected`. Otherwise it calls the reader and passes the result to `apply`. If the read fails, it logs a warning (`'Metrics gauge read failed'`) and leaves the gauge empty.
- `queueHeldJobsGauge`: a `Gauge` for the number of held jobs per channel. On each collect it resets, then sets a value per channel. A channel with no held jobs is absent.
- `queueHeldJobsOldestAgeGauge`: a `Gauge` for the age in seconds of the oldest held job per channel, computed as `max(0, now - oldestCreatedAt)`. The doc comment says an age above 15 minutes triggers the `HeldJobsStuck` alert.

## Relationships
- `src/infrastructure/observability/metrics-registry.ts`: supplies `metricsRegistry`, which all three metrics register against.
- `src/infrastructure/observability/metric-config.ts`: `counterConfig` and `gaugeConfig` turn the generated metric data entries into the metric definitions.
- `src/infrastructure/adapters/logger.ts`: its `logger` reports failed gauge reads with a warning.
- `src/infrastructure/persistence/job-store.ts`: per the doc comment, it owns the `jobs` collection and is expected to call `setHeldJobsReader`. Observability sits below persistence and so cannot import it.
- `src/infrastructure/adapters/queue.ts` and `src/infrastructure/adapters/job-drain.ts`: these are listed as graph neighbors. Nothing in this file's visible content imports them or references them directly. The dead-letter and held-job concepts it measures belong to that area.
- `tests/integration/job-drain.test.ts`, `tests/integration/job-store.test.ts` and `tests/unit/infrastructure/adapters/queue.test.ts`: neighbors in the graph. The file's content shows no further detail about them.

## Notes
- The gauges are skipped, not reported as zero, when Mongo is down or no reader is set. This is the same rule as the outbox gauge.
- Reads run inside `collect()`, so every scrape queries the reader. Failures are swallowed with a log line so that the scrape still answers.
- Until `setHeldJobsReader` is called, both gauges stay empty.
