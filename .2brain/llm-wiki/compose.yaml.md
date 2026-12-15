---
source: compose.yaml
source_sha256: 2e93f7dfb1f944fd33720b1b60b25d7723f58c897622a5cd81f722d4b42a4eb7
context_sha256: f8ac92bef214863f21833612d2fd5a2375e1b7ae6740a0f191965938adada127
generated_at: 2026-12-14T09:34:57.439541+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.yaml

## Purpose
The shared base of the Docker Compose stacks. It is never run alone: development layers `compose.override.yaml` on it (auto-loaded by a plain `docker compose up`), and production layers `compose.production.yaml` via an explicit `-f compose.yaml -f compose.production.yaml`. It holds the service names, the build definition for `app`, and the image pins that are identical in both stacks.

## Key elements
- `app`: the API, built from context `.` with `docker/Dockerfile`. Each overlay chooses its own `build.target` stage.
- `database`: MongoDB `mongo:9.0.8`, digest-pinned.
- `cache` and `limits`: two Redis instances (response cache and rate-limit store) on the same `redis:8.10.3-alpine` digest-pinned image.
- `media`: Garage `v2.5.0` (single-node S3-compatible bucket), digest-pinned. Overlays set its command, secrets and ports.
- `queue`: RabbitMQ, declared as an empty mapping (`{}`). Its image is deliberately set per overlay, because development adds the management UI.
- `prometheus`, `alertmanager`, `loki`, `alloy`: the monitoring stack, digest-pinned and identical in both stacks. Development profile is `observability`; production profile is `monitoring`, and each overlay sets its own.

## Relationships
- `compose.override.yaml` (dev) and `compose.production.yaml` (prod) are the two overlays. Each must define every service listed here, along with its profiles, ports, environment, hardening and healthcheck.

## Notes
- Rule: a key lives in exactly one of the three files, and no overlay overrides a value.
- As a result, `!reset` and `!override` are not used (podman-compose 1.6.0 breaks on both for mappings).
- `${VAR:?}` is not used here, because development reads this file too.
- Any image bump for a pinned service must update the tag and the `@sha256` digest together. For the two Redis services, update both entries.
