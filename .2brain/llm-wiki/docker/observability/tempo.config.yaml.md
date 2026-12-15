---
source: docker/observability/tempo.config.yaml
source_sha256: 3ff238d8a43cf66c5d5cb384f1fcaa2021a7e0650b9924b53fc6dca13067aff6
context_sha256: 4585ea148077ac89aa6a5d8de57468a1e41241e24baef8873cd8361cb0f27c98
generated_at: 2026-12-14T09:43:02.884199+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/tempo.config.yaml

## Purpose
Configuration for Grafana Tempo, the distributed-trace store in the local observability stack. Tempo does not auto-discover ports or storage, so this file defines both. It keeps local setup simple: a single process with local-disk storage, while still ingesting traces over real OTLP.

## Key elements
- `server.http_listen_port: 3200` — Tempo HTTP API/UI port inside the container network.
- `distributor.receivers.otlp.protocols`:
  - `http` on `0.0.0.0:4318` — the main ingest path for app traces.
  - `grpc` on `0.0.0.0:4317` — enabled for tooling compatibility.
- `backend_worker.compaction.block_retention: 24h` — traces are kept for one day in local development.
- `storage.trace`:
  - `backend: local` — filesystem backend, with no external dependencies.
  - `wal.path: /var/tempo/wal` — write-ahead log for in-flight data across restarts.
  - `local.path: /var/tempo/blocks` — final block storage, mounted from a host volume.

## Relationships
- `otel-collector.config.yaml`: the comments say app traces normally reach Tempo via the OTel Collector over OTLP HTTP. The OTLP receiver endpoints defined here (4318 for HTTP, 4317 for gRPC) are therefore what the collector's exporter should target. The collector's own config is not shown here.

## Notes
- Retention is 24h, so traces disappear after a day.
- `/var/tempo/wal` and `/var/tempo/blocks` are container paths. The `blocks` path is described as a host-volume mount, defined outside this file.
- Receivers bind to `0.0.0.0`, so they accept connections on all interfaces inside the container.
