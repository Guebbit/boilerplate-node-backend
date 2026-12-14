---
source: tests/storage/support/garage.ts
generated_at: 2026-12-14T08:45:13.166957+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/storage/support/garage.ts

## Purpose

Starts a throwaway Garage (the S3-compatible server the image store uses in production) in a container, with one bucket and one key, for the `tests/storage` suite. It launches Garage the way the compose stacks' `media` service does: the image pinned in `compose.yaml`, the committed `docker/garage.toml`, and `--single-node --default-bucket`. The suite therefore exercises the production recipe, and a Dependabot bump of the image pin also moves the suite.

## Key elements

- `TestGarage` (interface): the connection settings the store needs.
  - `endpoint`: the S3 API URL.
  - `webEndpoint`: the website endpoint, which picks the bucket by Host (`media.web.garage`).
  - `bucket`, `region`, `accessKeyId`, `secretAccessKey`.
  - `stop`: removes the container and never rejects.
- `startGarage()`: the only export besides the interface.
  - It rejects immediately if no container engine is available.
  - It generates a random access key (`GK` plus 24 hex digits) and a random secret (64 hex digits).
  - It starts the container with:
    - the image from `composeImage('compose.yaml', 'media')`;
    - name prefix `boilerplate-garage-storage`;
    - ports 3900 (S3) and 3902 (web);
    - the label `crew=boilerplate`;
    - a random `GARAGE_RPC_SECRET`, plus `GARAGE_DEFAULT_BUCKET`, `GARAGE_DEFAULT_ACCESS_KEY` and `GARAGE_DEFAULT_SECRET_KEY`;
    - `docker/garage.toml` mounted read-only at `/etc/garage.toml`;
    - args `/garage server --single-node --default-bucket`.
  - It waits for readiness, then resolves with the settings. The endpoints are `http://127.0.0.1:<hostPort>`, taken from `hostPorts[0]` (S3) and `hostPorts[1]` (web).
- `ready` (internal): polls `<engine> exec <name> /garage status` every 500 ms until it succeeds or the deadline passes. This mirrors the compose healthcheck.
- `BUCKET = 'media'`: matches the compose services' `GARAGE_DEFAULT_BUCKET`.

## Relationships

- `tests/support/container-engine.ts` provides `containerEngine`, `containerEngineAvailable` and `startContainer`. All container lifecycle work is delegated to it.
- `tests/support/compose-image.ts` provides `composeImage`, which resolves the image pinned for the `media` service in `compose.yaml`.
- `tests/support/paths.ts` provides `REPO_ROOT`, used to locate `docker/garage.toml`.
- `tests/storage/image-store.contract.test.ts` and `tests/storage/media-bucket.test.ts` are the storage tests that run against this server.
- `scenarios/support/live-broker.ts` is a graph neighbor. The file itself shows no direct interaction with it.

## Notes

- The suite deliberately refuses to skip when no container engine is found. The error says to set `CONTAINER_ENGINE` (default podman), because this suite is the only check of the S3 image store against a real server.
- If readiness doesn't succeed within 60 s, the container is stopped and the last `garage status` error is rethrown.
- The `Z` mount option relabels the file for SELinux hosts and has no effect elsewhere.
- The credentials and RPC secret are random for each start, so nothing is hard-coded.
