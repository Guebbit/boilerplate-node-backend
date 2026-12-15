---
source: src/modules/observability/services/figures.ts
source_sha256: f1f244748aa1faca9b5df28293da3abe79bb2dfcfae3ea62a21175114238f72f
context_sha256: c08c542677de4590dca0f578dd652a43ff95481d147eb0f0e5c113934a524195
generated_at: 2026-12-14T12:10:04.475266+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/services/figures.ts

## Purpose
Holds the module-level registry of "figures" (named totals that other modules contribute to the metrics overview via `AppModule.figures`) and reads them on demand. The file names no figure itself and imports no sibling module.

## Key elements
- `setFigures(registered)`: replaces the registry with a lookup of `<module>.<name>` keys to `() => Promise<number>` readers. The registry starts empty. It is called once at boot from the `onRegistered` hook in `src/modules/observability/module.ts`. Tests call it again to install a fixture and to restore.
- `readFigures()`: runs every registered reader concurrently, in registration order, and returns `Promise<ObservabilityFigure[] | undefined>`.
  - It resolves `undefined` when nothing is registered, so the answer has no `figures` member.
  - A successful read gives `{ key, value }`.
  - A failed read is logged with `logger.error` (message `overview figure could not be read`, plus `figure` and `error`). It then gives `{ key }` with no `value`, so clients can tell a failure from zero.

## Relationships
- `src/infrastructure/adapters/logger.ts`: provides `logger`, used to report failed reads.
- `src/types/index.ts`: provides the `ObservabilityFigure` type.
- `src/modules/observability/module.ts`: calls `setFigures` from `onRegistered`, passing the lookup that `resolveFigures` built.
- `src/modules/observability/services/index.ts`: the services barrel for this module. I can't see its contents from this file.
- `src/modules/observability/tests/unit/figures.test.ts`: unit tests for this file. Tests reuse `setFigures` to install fixtures and restore.
- `src/modules/observability/tests/contract/api.contract.test.ts` and `scripts/contracts/asyncapi-bundles.ts`: related through the dependency graph. This file doesn't show how they use it.

## Notes
- A reader that throws synchronously is handled like a rejection, because each call is wrapped in `Promise.resolve().then(read)`.
- There is no timeout in this file. A slow query is ended by the database's `NODE_MONGO_MAX_TIME_MS`, and that surfaces as a failure that is logged and returned as `{ key }`.
- The registry is mutable module state, so the last `setFigures` call wins.
- Further detail is in `docs/modules/observability.md#overview-figures`.
