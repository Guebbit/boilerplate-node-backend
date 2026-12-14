---
source: src/infrastructure/persistence/command-metrics.ts
source_sha256: 38708186f7ef3cfa5da6eb272357ce5eb99e73595c9cedd77b5c56946d2f5b65
context_sha256: 1329db8b89ac82234535382711398faaa56dd2d8051ce99857b52e3e414e3378
generated_at: 2026-12-14T08:00:01.953185+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/command-metrics.ts

## Purpose

Records database command latency as a Prometheus histogram. It does this by listening to the MongoDB driver's own command-monitoring events. Every command is therefore observed once, whether it came from a repository method, a direct `Model.updateOne`, or an aggregate. The overview endpoint `GET /observability/metrics/overview` reads this histogram's `_count` by name.

## Key elements

- **`databaseOperationDuration`**: a `prom-client` `Histogram` registered on `metricsRegistry`. Its config comes from `histogramConfig(infrastructureMetricData.databaseOperationDuration)`. It is labeled by `collection`, `operation` and `outcome` (`success` or `error`). It is named after the OpenTelemetry database semantic conventions.
- **`observeDatabaseCommands(connection)`**: attaches `commandStarted`, `commandSucceeded` and `commandFailed` listeners to `connection.getClient()`.
  - It is idempotent. A module-level `WeakSet` of already-observed clients prevents duplicate listeners, which would double-count.
  - A per-client `Map` keyed by the driver's `requestId` holds the collection and operation from `commandStarted`. `finish` removes the entry on both success and failure, so the map holds only in-flight commands.
  - `finish` records `event.duration / 1000`, converting the driver's milliseconds to seconds.
- **`collectionOf` (internal)**: returns the collection from `command[commandName]` when it is a string. Otherwise it uses `command.collection`, which covers `getMore`. If neither is a string it returns `'none'`, as for `hello`, `endSessions` and `commitTransaction`.
- **`PendingCommand` (internal)**: the `{ collection, operation }` shape kept between start and finish.

## Relationships

- **`src/infrastructure/observability/metrics-registry.ts`**: supplies `metricsRegistry`, where the histogram is registered.
- **`src/infrastructure/observability/metric-config.ts`**: supplies `histogramConfig`, which builds the histogram options.
- **`src/infrastructure/runtime/database.ts`**: the connection passed to `observeDatabaseCommands` must have been opened with `COMMAND_MONITORING` there. Otherwise no events fire.
- **`tests/integration/persistence/command-metrics.test.ts`**, **`tests/support/database.ts`** and **`tests/unit/infrastructure/runtime/database.test.ts`**: test-side neighbors. This file shows no direct interaction with them beyond their covering the same area.

## Notes

- `observeDatabaseCommands` is a silent no-op for events if command monitoring was not enabled on the connection.
- Commands whose `commandStarted` was never recorded are skipped in `finish` and not observed.
- Label cardinality stays bounded. Collections are limited by the schema, and operations by the driver's command set.
