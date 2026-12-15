---
source: src/infrastructure/persistence/command-metrics.ts
source_sha256: 38708186f7ef3cfa5da6eb272357ce5eb99e73595c9cedd77b5c56946d2f5b65
context_sha256: 44998f4fadbb0819cd3864fc3cb4f299108207d196932ad1887b367bd0d87e1c
generated_at: 2026-12-14T10:51:24.120762+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/command-metrics.ts

## Purpose
Exposes a Prometheus histogram of database command latency, fed by the MongoDB driver's own command-monitoring events. Because the driver sees every command regardless of caller (repository method, direct `Model.updateOne`, aggregate), nothing is double-counted or missed. The `GET /observability/metrics/overview` endpoint reads the histogram's `_count` by name.

## Key elements
- **`databaseOperationDuration`**: a `prom-client` `Histogram` registered on `metricsRegistry`. Its config comes from `histogramConfig(infrastructureMetricData.databaseOperationDuration)`. It is named after the OpenTelemetry database semantic conventions so stock dashboards understand it. Labels are `collection`, `operation` and `outcome` (`success` or `error`).
- **`observeDatabaseCommands(connection)`**: attaches `commandStarted`, `commandSucceeded` and `commandFailed` listeners to the connection's client. It is idempotent.
  - On start, it stores `{ collection, operation }` in a per-client `pending` map keyed by the driver's `requestId`.
  - On success or failure, `finish` removes the entry and observes `event.duration / 1000` (the driver reports milliseconds, the histogram takes seconds) with the stored labels plus `outcome`.
- **`collectionOf(event)`**: reads the collection name from the command's own-name field (e.g. `{ find: 'notes' }`). It falls back to `command.collection` (used by `getMore`) and then to `'none'`.
- **`observed`**: a `WeakSet` of clients that already have listeners attached.

## Relationships
- `src/infrastructure/observability/metrics-registry.ts`: supplies `metricsRegistry`, where the histogram is registered.
- `src/infrastructure/observability/metric-config.ts`: supplies `histogramConfig`, which builds the histogram's definition from the generated infrastructure metric data.
- `src/infrastructure/runtime/database.ts`: must open the connection with `COMMAND_MONITORING`, or no events fire. It is the setup point that makes this module work.
- `src/modules/observability/tests/unit/metrics-overview.test.ts`: relates to the overview endpoint that reads this histogram's `_count`.
- `tests/integration/persistence/command-metrics.test.ts`, `tests/support/database.ts` and `tests/unit/infrastructure/runtime/database.test.ts`: test and support code for this module and the database runtime.

## Notes
- Calling `observeDatabaseCommands` twice on the same client is a no-op. This prevents double-counting.
- Commands that target no collection (`hello`, `endSessions`, `commitTransaction`) are labelled `collection="none"`.
- The `pending` map holds only in-flight commands, because entries are removed on both success and failure.
- If a finish event has no matching pending entry, it is silently ignored.
