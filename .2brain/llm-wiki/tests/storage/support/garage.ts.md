---
source: tests/storage/support/garage.ts
generated_at: 2026-12-19T04:43:51.913888+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/storage/support/garage.ts

## Purpose
Starts a throwaway single-node Garage (the S3-compatible server the image store uses in production) with one bucket and one key, for the `tests/storage` suite. It launches Garage the way the compose stacks' `media` service does: the image pinned in `compose.yaml`, the committed `docker/garage.toml`, and `--single-node --default-bucket`. The suite therefore exercises the production recipe, and a Dependabot bump of the image pin also moves the suite.

## Key elements
- `TestGarage` (interface): the connection settings a test needs.
  - `endpoint`: the S3 API URL.
  - `webEndpoint`: the website endpoint, which picks the bucket by Host (`media.web.garage`).
  - `bucket`, `region`, `accessKeyId`, `secretAccessKey`.
  - `stop`: removes the container and never rejects.
- `startGarage()`: the only export besides the interface.
  - It rejects if no container engine is available.
  - It generates a random key id (`GK` plus 24 hex digits), a random secret and a random RPC secret.
  - It starts the container, waits until it is ready, and resolves with a `TestGarage`.
  - If readiness fails, it stops the container and rethrows the error.
- `ready(name, deadline)` (internal): polls `<engine> exec <name> /garage status` every 500 ms until it succeeds or the deadline passes. This mirrors the compose healthcheck. `startGarage` gives it 60 s.
- Constants: `BUCKET = 'media'`, `S3_PORT = 3900`, `WEB_PORT = 3902`. The region is the literal `'garage'`.

## Relationships
- `tests/support/container-engine.ts` supplies `containerEngine`, `containerEngineAvailable` and `startContainer`. `startContainer` runs the container and returns its name, the mapped host ports (S3 first, web second) and `stop`.
- `tests/support/compose-image.ts` supplies `composeImage('compose.yaml', 'media')`, which reads the image pinned for the `media` service.
- `tests/support/paths.ts` supplies `REPO_ROOT`, used to locate `docker/garage.toml` for the read-only mount.
- `tests/storage/image-store.contract.test.ts` and `tests/storage/media-bucket.test.ts` are the storage tests in the same directory, and they sit next to this file in the graph. The file itself only describes `startGarage` as serving `tests/storage`.
- `scenarios/support/live-broker.ts` is a graph neighbor. This file shows no direct interaction with it.

## Notes
- The suite deliberately refuses to skip. If no container engine is on PATH, `startGarage` rejects with an error that names `CONTAINER_ENGINE` (default podman). It is the only check of the S3 image store against a real server.
- Containers are labelled `crew=boilerplate` and named with the prefix `boilerplate-garage-storage`, so a leftover container can be traced to its owner.
- The config mount uses `:ro,Z`. `Z` relabels for SELinux hosts and does nothing elsewhere.
- Endpoints use `127.0.0.1` and the host ports that the engine mapped to the container ports.
