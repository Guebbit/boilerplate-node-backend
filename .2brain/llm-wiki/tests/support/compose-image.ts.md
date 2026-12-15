---
source: tests/support/compose-image.ts
source_sha256: cf9e6c31872e11117f71b10d450724285dba2cf3c28e390084c70e0349c79a22
context_sha256: 7a9587eda78952f0b7f2d5355b971b62cba2faff8f720714ebee1d5e9dd6da0a
generated_at: 2026-12-14T13:24:07.123799+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/compose-image.ts

## Purpose
Reads the image a compose file pins for a given service, as `repo:tag@sha256:digest`. The Redis and RabbitMQ test suites use it to start throwaway containers on the same image that dev and production run. The image string isn't duplicated in the tests, so a Dependabot bump of the compose file also moves the suite.

## Key elements
- `composeImage(file, service)`: reads `file` relative to `REPO_ROOT` and parses it as YAML. It returns `services[service].image` unchanged. It throws an `Error` (`<file> names no image for the service "<service>".`) if the service is missing or has no image.

## Relationships
- Imports `REPO_ROOT` from `tests/support/paths.ts` to resolve the compose file path.
- Uses the `yaml` package's `parse` and Node's `readFileSync`.
- Its neighbors are `tests/broker/support/rabbitmq.ts`, `tests/replicas/support/redis.ts` and `tests/storage/support/garage.ts`, which sit in the suite support folders. `tests/cross-cutting/production-topology.test.ts` is also listed. The file's own doc comment names only the Redis and RabbitMQ suites as consumers. The content doesn't show how the other neighbors use it.
- `tests/unit/support/compose-image.test.ts` is its unit test.

## Notes
- The YAML is parsed with `maxAliasCount: 1000` instead of the library default of 100. The comment says the default guards against hostile documents, and this compose file is trusted and uses many anchors.
- The file is read synchronously on every call. It isn't cached.
- The return value is the raw string and is not validated. Only a missing or falsy image causes an error.
