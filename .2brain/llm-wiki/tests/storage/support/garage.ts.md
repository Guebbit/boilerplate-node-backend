---
source: tests/storage/support/garage.ts
source_sha256: c9c1c348434f94df5496670c65a0b3b36eab7b58f71ba74a799717a965523546
context_sha256: 3f5b359e7bb465e70896bcf9b571c31dacdc85f94ce02f0c653404fc4b90cc43
generated_at: 2026-12-29T05:28:23.316889+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/storage/support/garage.ts

## Purpose
Starts a throwaway Garage (the S3-compatible server the image store uses in production) in a container, with one bucket and one key, for the `tests/storage` suite. It launches Garage the way the compose stacks' `media` service does. That means the image pinned in `compose.yaml`, the committed `docker/garage.toml`, and `--single-node --default-bucket`. The suite therefore tests the real recipe, and a Dependabot bump of the image pin also changes what the suite runs against.

## Key elements
- `TestGarage` (interface): what a test needs to reach the server.
  - `endpoint`: the S3 API URL.
  - `webEndpoint`: the website endpoint, which picks the bucket by Host (`media.web.garage`).
  - `bucket`, `region`, `accessKeyId`, `secretAccessKey`: the connection settings.
  - `logs()`: the server's stdout and stderr together.
  - `stop()`: removes the container and never rejects.
- `startGarage(environment?)`: the only export besides the type.
  - It rejects if no container engine is available.
  - It generates a random key id (`GK` plus 24 hex digits), a 64-hex secret, and a random RPC secret.
  - It starts the container and waits for readiness, then resolves with a `TestGarage`.
  - `environment` adds extra server variables, such as `RUST_LOG`.
- `ready(name, deadline)` (internal): polls `<engine> exec <name> /garage status` every 500 ms until it succeeds. It rethrows the last error once the deadline passes (60 s from container start).
- `logsOf(name)` (internal): runs `<engine> logs` and returns stdout plus stderr.
- Constants: `BUCKET = 'media'`, `S3_PORT = 3900`, `WEB_PORT = 3902`.

## Relationships
- `tests/support/container-engine.ts` supplies `containerEngine`, `containerEngineAvailable` and `startContainer`. `startContainer` runs the container and returns its name, mapped `hostPorts` and `stop`.
- `tests/support/compose-image.ts`: `composeImage('compose.yaml', 'media')` gets the pinned image.
- `tests/support/paths.ts`: `REPO_ROOT` locates `docker/garage.toml`, which is mounted read-only at `/etc/garage.toml`.
- `tests/storage/image-store.contract.test.ts` and `tests/storage/media-bucket.test.ts` are the graph neighbors in the storage suite. They presumably call `startGarage` to get a server. This file does not reference them.

## Notes
- The suite refuses to skip when no engine is found. It throws instead, because it is the only check of the S3 image store against a real server. The engine comes from `CONTAINER_ENGINE` (default podman).
- If readiness times out or fails, the container is stopped before the error is rethrown.
- The container gets the label `crew=boilerplate`, so a leftover container can be traced to its owner.
- The mount uses the `:ro,Z` options. `Z` relabels for SELinux hosts and is a no-op elsewhere.
- The bucket and key are created by Garage itself from `GARAGE_DEFAULT_BUCKET`, `GARAGE_DEFAULT_ACCESS_KEY` and `GARAGE_DEFAULT_SECRET_KEY`. The file runs no setup commands of its own.
- Endpoints use `127.0.0.1` with the host ports that were actually mapped.
