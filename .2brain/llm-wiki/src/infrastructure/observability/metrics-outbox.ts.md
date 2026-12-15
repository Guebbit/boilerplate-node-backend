---
source: src/infrastructure/observability/metrics-outbox.ts
source_sha256: 8bc7ed4eb2819106b0aea70143a08e5dee7a0a788495659070719d15b3113246
context_sha256: 51dfb8ba0e7cfce328a53fdaa8d4d5a0cc5613e243f52dfe1cda32ee48edf8c9
generated_at: 2026-12-14T10:49:43.926800+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-outbox.ts

## Purpose
Defines the Prometheus metrics for the transactional outbox: three counters the relay increments (published, retried, dead) and a gauge for how many events are still pending. Counters are used because the relay, in whichever process runs it, can report them without a database round trip. The module header points to `docs/understand/outbox.md#operating-it` for operational detail.

## Key elements
- `outboxEventsPublishedTotal` — Counter of events dispatched and marked published. A duplicate publish counts again.
- `outboxEventsRetriedTotal` — Counter of failed dispatch attempts that were rescheduled with backoff.
- `outboxEventsDeadTotal` — Counter of events parked as `dead` after exhausting all attempts. A rate above zero is the alert (`OutboxEventsDead`).
- `setOutboxPendingReader(reader)` — Registers an async `() => Promise<number>` that returns the number of rows still `pending`. It is stored in a module-level variable.
- `_outboxPendingGauge` — Gauge for `outbox_pending_events`. It is not exported. Its `collect()` calls the registered reader at scrape time and sets the result.

## Relationships
- `metric-config.ts` — supplies `counterConfig` / `gaugeConfig`, which are spread into each metric's options for the counters and the gauge.
- `metrics-registry.ts` — all four metrics register on `metricsRegistry`.
- `logger.ts` — the gauge's `collect()` uses the exported `logger` to log a warning when the reader fails.
- `src/kernel/outbox.ts` — not imported. Observability sits below the kernel, so the outbox model's owner is expected to call `setOutboxPendingReader` with a reader.
- `tests/integration/kernel/outbox.test.ts` — an integration test for the kernel outbox. Nothing in this file shows how it uses these metrics.

## Notes
- The gauge reports nothing until a reader is set. `collect()` also returns early when `mongoose.connection.readyState` is not `connected`, so a scrape stays fast while Mongo is down.
- If the reader rejects, the error is logged as `Metrics gauge read failed`, with the gauge name and the error. The gauge is left unset, and the scrape still answers.
- The gauge reads the database at scrape time because the writer and the relay may run in a different process from the one being scraped.
