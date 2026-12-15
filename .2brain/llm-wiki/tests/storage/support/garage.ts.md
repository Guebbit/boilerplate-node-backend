---
source: tests/storage/support/garage.ts
generated_at: 2026-12-14T13:22:19.136757+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/storage/support/garage.ts

## Purpose
Starts a throwaway Garage (the S3-compatible server the image store uses in production) in a container, with one bucket and one key, for the `tests/storage` suite. It launches Garage the way the compose stacks' `media` service does. It uses the image pinned in `compose.yaml`, the committed `docker/garage.toml`, and `--single-node --default-bucket`. The suite therefore tests the production recipe, and a Dependabot bump of the image pin also changes the image the suite runs against.

## Key elements
- `TestGarage` (interface): the connection settings tests need.
  - `endpoint`: the S3 API URL.
  - `webEndpoint`: the website endpoint, which picks the bucket by Host (`media.web.garage`).
  - `bucket`, `region`, `accessKeyId`, `secretAccessKey`.
  - `stop`: removes the container and never rejects.
- `startGarage()`: the only export besides the interface. It does the following:
  - Rejects if no container engine is available.
  - Generates a random key id (`GK` plus 24 hex digits), a random secret, and a random RPC secret.
  - Starts the container through `startContainer`. Env vars are `GARAGE_DEFAULT_BUCKET`, `GARAGE_DEFAULT_ACCESS_KEY` and `GARAGE_DEFAULT_SECRET_KEY`. `docker/garage.toml` is mounted read-only at `/etc/garage.toml`.
  - Waits for readiness, then resolves with `TestGarage` pointing at `127.0.0.1` on the mapped host ports.
- `ready` (internal): polls `<engine> exec <name> /garage status` every 500 ms until it succeeds or the deadline passes. This mirrors the compose healthcheck.
- Constants: bucket `media`, S3 port 3900, web port 3902 (container-internal), region `garage`.

## Relationships
- `tests/support/container-engine.ts`: supplies `containerEngine`, `containerEngineAvailable` and `startContainer`. These handle the engine binary, the availability check, and container start, naming, port mapping and `stop`.
- `tests/support/compose-image.ts`: `composeImage('compose.yaml', 'media')` resolves the pinned image for the `media` service.
- `tests/support/paths.ts`: `REPO_ROOT` locates the Garage config file for the mount.
- `tests/storage/image-store.contract.test.ts` and `tests/storage/media-bucket.test.ts`: the storage tests that use the running Garage.
- `scenarios/support/live-broker.ts`: a graph neighbor. No interaction is visible in this file.

## Notes
- The suite deliberately refuses to skip when no container engine is found. The error says to set `CONTAINER_ENGINE` (default podman).
- If readiness times out (60 s), the container is stopped before the error is rethrown.
- The mount option `Z` relabels the file for SELinux hosts and does nothing elsewhere.
- The container gets the label `crew=boilerplate` so a leftover container can be traced to its owner.
