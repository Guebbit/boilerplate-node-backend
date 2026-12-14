---
source: src/infrastructure/observability/metrics-outbox.ts
source_sha256: 8bc7ed4eb2819106b0aea70143a08e5dee7a0a788495659070719d15b3113246
context_sha256: 51dfb8ba0e7cfce328a53fdaa8d4d5a0cc5613e243f52dfe1cda32ee48edf8c9
generated_at: 2026-12-14T07:58:26.725376+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-outbox.ts

## Purpose
Defines the Prometheus metrics for the transactional outbox: three counters for relay activity and one gauge for the number of events still waiting to be published. Counters are used because the relay can report them from whatever process it runs in without a database round trip. See `docs/understand/outbox.md#operating-it`.

## Key elements
- `outboxEventsPublishedTotal` — Counter of events the relay dispatched and marked published. A duplicate publish counts again.
- `outboxEventsRetriedTotal` — Counter of failed dispatch attempts that were rescheduled with backoff.
- `outboxEventsDeadTotal` — Counter of events parked as `dead` after exhausting all attempts. A non-zero rate is the `OutboxEventsDead` alert.
- `setOutboxPendingReader(reader)` — Registers an async `() => Promise<number>` that returns the count of `pending` rows. It is called by the owner of the outbox model.
- `_outboxPendingGauge` (not exported) — Gauge for `outbox_pending_events`. Its `collect()` hook calls the registered reader at scrape time and sets the gauge to the result.

## Relationships
- `metric-config.ts` — supplies `counterConfig` and `gaugeConfig`, which build each metric's options from the generated metric data.
- `metrics-registry.ts` — all four metrics are registered on `metricsRegistry`.
- `logger.ts` — its `logger` is used to log a warning when a gauge read fails.
- `src/kernel/outbox.ts` — does not appear in this file's imports. The comment says the kernel owns the outbox model and is expected to supply the pending-count reader through `setOutboxPendingReader`, because observability sits below the kernel and cannot import it.
- `tests/integration/kernel/outbox.test.ts` — a related test neighbor. The file content does not show how it interacts with this module.

## Notes
- The gauge reads nothing (and stays unset) if no reader has been registered or if `mongoose.connection.readyState` is not `connected`. This keeps scrapes fast while Mongo is down.
- If the reader rejects, the error is logged as a warning (`Metrics gauge read failed`) and swallowed, so the scrape still answers.
- The reader is stored in a module-level variable, so a later `setOutboxPendingReader` call replaces the earlier one.
- The pending count is read from the database at scrape time, not tracked in-process, because the writer and relay may run in different processes from the one being scraped.
