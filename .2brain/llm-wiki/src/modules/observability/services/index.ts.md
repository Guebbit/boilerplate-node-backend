---
source: src/modules/observability/services/index.ts
source_sha256: c29e926683bb9e4b12f65a8db942bfe42e46eaeb8cec06111c851ea6175b6299
context_sha256: ffe69fe419f430d1717247813ba11b653d9c15b9157d1b51002a9948316e6032
generated_at: 2026-12-14T12:10:26.798706+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/services/index.ts

## Purpose
Barrel file for the observability module's services. It gathers the service functions into a single `observabilityService` object, so the rest of the codebase has one entry point for the module's payloads and probes.

## Key elements
- **`observabilityService`**: the exported object. Its members are:
  - `buildObservabilityPayload` and `streamObservabilityMetrics`, from `stream.ts` (the live SSE feed).
  - `buildObservabilityHealth`, from `health.ts` (the full `GET /observability/health` payload).
  - `jobHealth`, from `job-health.ts` (the lease side of health).
  - `dependencyHealth` and `overallStatus`, from `dependency-health.ts` (the adapter side of health).
  - `queueHealth`, from `parked-jobs.ts` (the queue side of health).
  - `processSnapshot`, from `process-snapshot.ts`. The file's doc comment calls it the one process reader that every payload shares.
  - `readFigures`, from `figures.ts` (the totals that other modules add to the overview).
- **Type re-exports**:
  - `DependencyHealth`, from `dependency-health.ts`.
  - `ProcessMemorySnapshot` and `ProcessSnapshot`, from `process-snapshot.ts`.

## Relationships
- It imports from the sibling service files `stream.ts`, `health.ts`, `job-health.ts`, `dependency-health.ts`, `parked-jobs.ts`, `process-snapshot.ts` and `figures.ts`. It adds no logic of its own.
- `health.ts` is built from `job-health.ts`, `dependency-health.ts` and `parked-jobs.ts`, according to the module doc comment.
- The controllers `get-observability-events.ts`, `get-observability-health.ts` and `get-observability-metrics-overview.ts` and the module's `index.ts` are graph neighbors. They are the consumers of this barrel.
- The unit test `get-observability-events.test.ts` is also a neighbor.

## Notes
- Types are re-exported with `export type`, so they leave no runtime footprint.
- A new service needs two edits here: an import and an entry in `observabilityService`.
