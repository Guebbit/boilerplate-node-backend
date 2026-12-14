---
source: tests/support/compose-image.ts
source_sha256: cf9e6c31872e11117f71b10d450724285dba2cf3c28e390084c70e0349c79a22
context_sha256: 086b0eddee23457cf7c9b677a3367ba2d58339801e43d76758c4c7843fc0917b
generated_at: 2026-12-14T08:45:55.339913+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/compose-image.ts

## Purpose
Reads the image reference a compose file pins for a given service, so the throwaway containers in the Redis and RabbitMQ test suites run the same image as dev and production. The image string is read from the compose file instead of being duplicated, so a Dependabot bump of that file also updates the suites.

## Key elements
- `composeImage(file, service)`: the only export.
  - Reads `file`, resolved relative to `REPO_ROOT`, and parses it as YAML.
  - Returns `services[service].image` unchanged, in the form `repo:tag@sha256:digest`.
  - Throws an `Error` of the form `<file> names no image for the service "<service>".` when the service is missing or has no image.

## Relationships
- `tests/support/paths.ts`: supplies `REPO_ROOT`, which anchors the compose file path.
- `tests/replicas/support/redis.ts` and `tests/broker/support/rabbitmq.ts`: the Redis and RabbitMQ suite support files, which use this to choose their container images. The doc comment names the `cache` and `queue` services.
- `tests/storage/support/garage.ts`: listed as a graph neighbor. Nothing in this file refers to it.
- `tests/unit/support/compose-image.test.ts`: the unit test for this helper.

## Notes
- The YAML parser is called with `maxAliasCount: 1000`, above the library default of 100. The default guards against hostile documents, and the compose file here is trusted and uses many anchors.
- The parsed document is cast to a `services` map without validation. Only a missing `image` is checked.
- The file is read synchronously on each call, with no caching.
