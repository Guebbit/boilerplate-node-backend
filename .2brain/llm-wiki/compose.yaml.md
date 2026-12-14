---
source: compose.yaml
source_sha256: 2e93f7dfb1f944fd33720b1b60b25d7723f58c897622a5cd81f722d4b42a4eb7
context_sha256: 289e6dbd2063336acbaaff3ea44bdc002b520b57a7e536534d1be0f4d1dd12f8
generated_at: 2026-12-14T06:47:43.385934+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.yaml

## Purpose
The shared base of the Docker/Podman Compose setup. It is never run alone. It holds the service names, how `app` is built, and the image pins that are identical in both stacks. Environment-specific settings live in two overlay files.

## Key elements
- **`app`**: the API. Builds from context `.` with `docker/Dockerfile`. Each overlay picks its own build `target` stage.
- **`database`**: MongoDB 9.0.8, pinned by digest.
- **`cache`** and **`limits`**: two Redis instances (8.10.3-alpine, digest-pinned) from the same image. `cache` is the response cache and `limits` is the rate-limit store.
- **`media`**: Garage v2.5.0, a single-node S3-compatible media bucket. It is digest-pinned.
- **`queue`**: RabbitMQ, declared as an empty `{}`. Its image differs between stacks (development adds the management UI), so each overlay sets it.
- **`prometheus`, `alertmanager`, `loki`, `alloy`**: the monitoring stack, with digest-pinned images. Development puts them under the `observability` profile and production under `monitoring`. Each overlay sets its own profile.

## Relationships
- **`compose.override.yaml`**: the development overlay. A plain `docker compose up` auto-loads it beside this file. It sets profiles, ports, environment, hardening and healthchecks for every service listed here.
- **`compose.production.yaml`**: the production overlay. It must always be passed explicitly as `-f compose.yaml -f compose.production.yaml`. The explicit `-f` turns the auto-load of the override file off.
- **`docker/observability/prometheus.config.yaml`**, **`github/dependabot.yml`**, **`github/workflows/ci.yml`** and **`github/workflows/image-scan.yml`** are graph neighbors. This file does not reference them directly. The digest-pinned images here are what tooling such as dependency updates and image scanning would act on.

## Notes
- **One file per key.** A key lives in exactly one of the three files. A service listed here must exist in both overlays.
- **No overrides.** Overlays never override a value, so there is no `!reset` or `!override`. podman-compose 1.6.0 breaks on both for mappings.
- **No `${VAR:?}` here.** Development reads this file too, so required-variable checks cannot go in it.
- **Pins live here.** Image tags and digests are changed in this file only when both stacks share them. Images that differ between stacks (`queue`) are set in the overlays.
- **Deploy script.** `docker/deploy.sh` always passes both `-f` files for production.
- **More detail.** See `docs/operate/ways-to-deploy/docker-server.md#the-production-compose-file`.
