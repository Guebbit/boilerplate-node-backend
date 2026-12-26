---
source: tests/storage/support/garage.ts
source_sha256: c999e5b57b4d4d6c536a53d8783e458915630b30e148ab67f4229efcb185f22c
context_sha256: 3c39bceff6ce5ade3ad9c66ce378569142b42815ca9e71bfaa13f9c10ad3481c
generated_at: 2026-12-24T23:38:16.756240+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/storage/support/garage.ts

## Purpose
Starts a throwaway single-node Garage (the S3-compatible server the image store uses in production) in a container, with one bucket and one key, for the `tests/storage` suite. It launches Garage the way the compose stacks' `media` service does: the image pinned in `compose.yaml`, the committed `docker/garage.toml`, and `--single-node --default-bucket`. The suite therefore exercises the production recipe, and a Dependabot bump of the image pin moves the suite with it.

## Key elements
- `TestGarage` (interface): connection settings handed to tests: `endpoint` (S3 API), `webEndpoint` (website endpoint, which picks the bucket by Host, `media.web.garage`), `bucket`, `region`, `accessKeyId`, `secretAccessKey`, and `stop()` (removes the container; never rejects).
- `startGarage()`: the only export. It does the following:
  - Rejects with a descriptive error if no container engine is available.
  - Generates a random key id (`GK` plus 24 hex digits), a random secret, and a random `GARAGE_RPC_SECRET`.
  - Starts the container, publishing ports 3900 (S3) and 3902 (web).
  - Mounts `docker/garage.toml` read-only at `/etc/garage.toml`.
  - Sets `GARAGE_DEFAULT_BUCKET`, `GARAGE_DEFAULT_ACCESS_KEY` and `GARAGE_DEFAULT_SECRET_KEY`.
  - Waits for readiness, then resolves with a `TestGarage` whose endpoints are `http://127.0.0.1:<hostPort>`.
- `ready(name, deadline)` (internal): polls `<engine> exec <name> /garage status` every 500 ms, retrying until the deadline. `startGarage` gives it 60 s.
- Constants: `BUCKET = 'media'`, `S3_PORT = 3900`, `WEB_PORT = 3902`. The region is fixed at `'garage'`.

## Relationships
- `tests/support/container-engine.ts`: supplies `containerEngine`, `containerEngineAvailable()` and `startContainer()`. That is where container launch, port mapping and `stop` come from.
- `tests/support/compose-image.ts`: `composeImage('compose.yaml', 'media')` resolves the image the compose file pins for the `media` service.
- `tests/support/paths.ts`: `REPO_ROOT` locates the Garage config file for the bind mount.
- `tests/storage/image-store.contract.test.ts` and `tests/storage/media-bucket.test.ts`: the storage tests that run against the server this module starts.
- `scenarios/support/live-broker.ts`: a related graph neighbor. This file shows no direct interaction with it.

## Notes
- The suite deliberately refuses to skip when no container engine is found. It is the only check of the S3 image store against a real server. The engine is chosen via `CONTAINER_ENGINE` (default podman, per the error message).
- If readiness times out or fails, the container is stopped and the error is rethrown, so no container is left behind.
- Containers carry the label `crew=boilerplate` and a `boilerplate-garage-storage` name prefix, so leftovers can be traced to their owner.
- The mount option `Z` relabels for SELinux hosts and does nothing elsewhere.
