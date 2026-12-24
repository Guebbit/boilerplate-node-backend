---
source: compose.yaml
source_sha256: 2e93f7dfb1f944fd33720b1b60b25d7723f58c897622a5cd81f722d4b42a4eb7
context_sha256: 172f01982bd06201d6fe089e2149b70f0b282366c0b94eeeb47cac5d9953f8b1
generated_at: 2026-12-24T23:12:40.691012+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.yaml

## Purpose
The base Compose file shared by the development and production stacks. It is never run on its own. It holds the service names, the build definition for `app`, and the image pins that are identical in both stacks. Environment-specific settings live in two overlay files.

## Key elements
- `app`: the API. Built from context `.` with `docker/Dockerfile`. Each overlay picks its own `build.target` stage.
- `database`: MongoDB 9.0.8, pinned by digest.
- `cache` and `limits`: two Redis instances (8.10.3-alpine, digest-pinned) on the same image. `cache` is the response cache and `limits` is the rate-limit store.
- `media`: Garage v2.5.0 (digest-pinned), a single-node S3-compatible media bucket. Each overlay sets its command, secrets and ports.
- `queue`: RabbitMQ, declared as an empty `{}`. Its image differs by design, because development adds the management UI, so each overlay sets it.
- Monitoring services, all digest-pinned: `prometheus` (v3.13.5), `alertmanager` (v0.35.0), `loki` (3.7.10) and `alloy` (v1.22.0).

## Relationships
- **`docker/observability/loki.config.yaml`:** this file only declares the `loki` service and its image. It does not reference the config file. Any mount of `loki.config.yaml` is set outside this file, in the overlays.

## Notes
- **Two overlays:** a dev overlay is auto-loaded next to this file by a plain `docker compose up`. The production overlay is always passed explicitly with `-f`, which disables the auto-load, and the deploy script passes both files.
- **One file per key:** a key lives in exactly one of the three files. Every service listed here must exist in both overlays. The overlays set profiles, ports, environment, hardening and healthchecks.
- **No overrides:** overlays never override a value from this file. This avoids `!reset` and `!override`, which break on mappings in podman-compose 1.6.0.
- **No `${VAR:?}`:** required-variable checks stay out of this file because development reads it too.
- **Monitoring profiles:** the monitoring services run under the `observability` profile in development and the `monitoring` profile in production. Both use the same images, and each overlay sets its own profile.
- The header comment points to a docs page on the production compose file for more detail.
