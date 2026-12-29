---
source: compose.yaml
source_sha256: 2e93f7dfb1f944fd33720b1b60b25d7723f58c897622a5cd81f722d4b42a4eb7
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T05:49:25.970774+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.yaml

## Purpose
The base Docker Compose file shared by the development and production stacks. It is never run alone. It holds the service names, how `app` is built, and the image pins that are identical in both stacks. Environment-specific settings live in overlay files.

## Key elements
- `app`: the API. It builds from context `.` with `docker/Dockerfile`. Each overlay picks its own Dockerfile stage through `build.target`.
- `database`: MongoDB `mongo:9.0.8`, pinned by digest.
- `cache` and `limits`: two Redis instances (the response cache and the rate-limit store). Both use the same digest-pinned `redis:8.10.3-alpine` image.
- `media`: Garage `v2.5.0`, a single-node S3-compatible media bucket, pinned by digest. Each overlay sets its command, secrets and ports.
- `queue`: RabbitMQ, declared as an empty mapping (`{}`). The image is deliberately left to each overlay, because development adds the management UI.
- `prometheus`, `alertmanager`, `loki`, `alloy`: the monitoring stack, each pinned by digest. Both stacks run these exact images.

## Relationships
- `compose.override.yaml` (development) is auto-loaded next to this file by a plain `docker compose up`.
- `compose.production.yaml` (production) is always combined as `-f compose.yaml -f compose.production.yaml`. `docker/deploy.sh` always passes both files.
- `docker/Dockerfile` is the build file for `app`.
- Both overlays set profiles, ports, environment, hardening and healthchecks for every service listed here. Development puts the monitoring services under the `observability` profile and production puts them under `monitoring`.
- The header points to `docs/operate/ways-to-deploy/docker-server.md#the-production-compose-file` for more detail.

## Notes
- A key lives in exactly one of the three files. A service declared here must exist in both overlays.
- No overlay overrides a value. This avoids `!reset` and `!override`, which break mappings in podman-compose 1.6.0.
- No `${VAR:?}` required-variable syntax appears here, because development reads this file too.
- An explicit `-f` turns off the auto-load of `compose.override.yaml`. This is why production must name both files.
