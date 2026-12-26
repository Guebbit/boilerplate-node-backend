---
source: compose.yaml
source_sha256: 2e93f7dfb1f944fd33720b1b60b25d7723f58c897622a5cd81f722d4b42a4eb7
context_sha256: dc4a7001088dc74f8b03cceecf2538b467476842407c57b07427c7af0f5a3c96
generated_at: 2026-12-24T23:22:58.414913+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.yaml

## Purpose
The shared base of both Docker/Podman Compose stacks. It declares the service names, how `app` is built, and the image pins that are identical in development and production. It is never run on its own: it is always layered with an overlay.

## Key elements
- **`app`**: the API. Built from context `.` with `docker/Dockerfile`. Each overlay picks its own stage via `build.target`.
- **`database`**: MongoDB `mongo:9.0.8`, digest-pinned.
- **`cache`** and **`limits`**: two Redis instances (the response cache and the rate-limit store) that share one image, `redis:8.10.3-alpine`, digest-pinned.
- **`media`**: Garage `v2.5.0`, a single-node S3-compatible media bucket, digest-pinned. Each overlay sets its command, secrets and ports.
- **`queue`**: RabbitMQ, declared as an empty mapping (`{}`). Its image differs on purpose, because development adds the management UI, so each overlay sets it.
- **`prometheus`**, **`alertmanager`**, **`loki`**, **`alloy`**: the monitoring stack, with digest-pinned images that are the same in both stacks.

## Relationships
- **`compose.override.yaml`**: the development overlay. Docker Compose loads it automatically beside this file on a plain `docker compose up`. It supplies the per-service settings this file leaves out (profiles, ports, environment, hardening, healthcheck, build target). It puts the monitoring services under the `observability` profile.
- **`docs/understand/defences/infrastructure.md`**: a related documentation page for the infrastructure these services make up.

## Notes
- **Production overlay**: production uses a separate overlay file, always passed together with this one via explicit `-f` flags. An explicit `-f` turns off the auto-load of the development overlay. The production overlay puts the monitoring services under the `monitoring` profile.
- **One file per key**: a key lives in exactly one of the three files. Every service listed here must also exist in both overlays.
- **No overrides**: no overlay overrides a value from this file. This avoids `!reset` and `!override`, which break on mappings in podman-compose 1.6.0.
- **No `${VAR:?}`**: required-variable interpolation is avoided here because development reads this file too.
- **Image pins**: the images are pinned by tag and sha256 digest. Bump both together.
