---
source: compose.yaml
source_sha256: 2e93f7dfb1f944fd33720b1b60b25d7723f58c897622a5cd81f722d4b42a4eb7
context_sha256: c9c1d55fd36c1b77d89f42f3c6fafa855d81cca36fe844c9e928dda06ec234bb
generated_at: 2026-12-29T05:02:33.923554+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.yaml

## Purpose
The shared base of the Docker Compose stacks. It is never run alone. It holds only what is identical in development and production: the service names, how `app` is built, and the pinned images that both stacks share. Each environment layers an overlay on top of it.

## Key elements
- **`app`**: the API. Built from context `.` with `docker/Dockerfile`. Each overlay chooses its own `build.target` stage.
- **`database`**: MongoDB `9.0.8`, pinned by digest.
- **`cache`** and **`limits`**: two Redis instances (the response cache and the rate-limit store) that use the same `redis:8.10.3-alpine` digest-pinned image.
- **`media`**: Garage `v2.5.0`, a single-node S3-compatible bucket, pinned by digest.
- **`queue`**: RabbitMQ, declared as an empty `{}`. Its image differs between environments (development adds the management UI), so each overlay sets it.
- **Monitoring services**: `prometheus` (v3.13.5), `alertmanager` (v0.35.0), `loki` (3.7.10) and `alloy` (v1.22.0), all pinned by digest.

## Relationships
- **`compose.override.yaml`** (dev): a plain `docker compose up` auto-loads it next to this file. It sets profiles (the monitoring services go under `observability`), ports, environment, hardening and healthchecks, plus the `queue` image and the `app` build target.
- **`compose.production.yaml`** (prod): always combined as `-f compose.yaml -f compose.production.yaml`. `docker/deploy.sh` always passes both. It sets the same kinds of keys, and the monitoring services go under `monitoring`.
- Every service listed here must exist in both overlays.

## Notes
- **One file per key.** A key lives in exactly one of the three files, and no overlay overrides a value from this file.
- **No `!reset` or `!override`.** podman-compose 1.6.0 breaks on both for mappings.
- **No `${VAR:?}` here.** Development reads this file too, so required-variable checks would break it.
- **Explicit `-f` disables the override auto-load.** That is why production must name both files.
- **Image bumps.** An image shared by both stacks is changed here once. Digests are pinned, so update the tag and the digest together.
- More detail is in `docs/operate/ways-to-deploy/docker-server.md#the-production-compose-file`.
