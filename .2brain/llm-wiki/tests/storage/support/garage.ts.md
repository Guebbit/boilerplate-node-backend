---
source: tests/storage/support/garage.ts
source_sha256: c9c1c348434f94df5496670c65a0b3b36eab7b58f71ba74a799717a965523546
context_sha256: 3f5b359e7bb465e70896bcf9b571c31dacdc85f94ce02f0c653404fc4b90cc43
generated_at: 2026-12-29T06:42:15.459083+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/storage/support/garage.ts

## Purpose
Starts a throwaway, single-node Garage (the S3-compatible server the image store uses in production) in a container, with one bucket and one key, for the `tests/storage` suite. It launches Garage the same way the compose `media` service does: the image pinned in `compose.yaml`, the committed `docker/garage.toml`, and `--single-node --default-bucket`. The suite therefore tests the real recipe, and a Dependabot bump of the image pin automatically changes what the suite runs against.

## Key elements
- `TestGarage` (interface): the connection details the store needs.
  - `endpoint`: the S3 API URL.
  - `webEndpoint`: the website endpoint, which picks the bucket by Host (`media.web.garage`).
  - `bucket`, `region`, `accessKeyId` and `secretAccessKey`: the credentials and bucket settings.
  - `logs()`: stdout and stderr from the container so far.
  - `stop()`: removes the container and never rejects.
- `startGarage(environment?)`: the only export besides the interface.
  - Rejects if no container engine is available.
  - Generates a random key id (`GK` plus 24 hex digits), a random secret and a random RPC secret.
  - Starts the container with `startContainer` and waits for it to become ready.
  - Resolves with a `TestGarage`.
  - `environment` adds extra server variables, for example `RUST_LOG`.
- `ready(name, deadline)` (internal): polls `<engine> exec <name> /garage status` every 500 ms until it succeeds, like the compose healthcheck. It rethrows the last error once the deadline has passed.
- `logsOf(name)` (internal): runs `<engine> logs` and returns stdout and stderr concatenated.
- Constants: `BUCKET = 'media'`, `S3_PORT = 3900`, `WEB_PORT = 3902`.

## Relationships
- `tests/support/container-engine.ts` provides `containerEngine`, `containerEngineAvailable` and `startContainer`. They handle the engine binary, the availability check, and container start with a name prefix, ports, labels, env, mounts and args. The container's host-mapped ports and `stop` come from `startContainer`.
- `tests/support/compose-image.ts`: `composeImage('compose.yaml', 'media')` resolves the pinned Garage image.
- `tests/support/paths.ts`: `REPO_ROOT` locates `docker/garage.toml`, which is mounted at `/etc/garage.toml`.
- `tests/storage/image-store.contract.test.ts` and `tests/storage/media-bucket.test.ts` are the neighbors that use this helper to get a live Garage.

## Notes
- The suite refuses to skip when no container engine is found. The error says to make one available (`CONTAINER_ENGINE`, default podman), because this suite is the only check of the S3 image store against a real server.
- Readiness times out 60 s after start. If it fails, the container is stopped before the error is rethrown.
- The config mount uses `:ro,Z`. `Z` relabels the file for SELinux hosts and does nothing elsewhere.
- The container carries the label `crew=boilerplate` so a leftover container can be traced to its owner.
- The host ports are mapped from `[S3_PORT, WEB_PORT]`. `hostPorts[0]` is used for S3 and `hostPorts[1]` for the web endpoint, so the order matters.
- The region is fixed at `garage`, and the endpoints use `127.0.0.1`.
