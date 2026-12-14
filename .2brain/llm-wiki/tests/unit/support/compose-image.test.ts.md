---
source: tests/unit/support/compose-image.test.ts
source_sha256: 6fb87d5d5e372e01e2d6e5ec06eb15d8c84eb9a791993a5149d256dd68c90f23
context_sha256: a53492398b1bf2d73e53a3a4d3277d6f5a3858855f88704f3e7b3c0062f71de8
generated_at: 2026-12-14T09:33:54.783136+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/compose-image.test.ts

## Purpose
Unit tests for the `composeImage` test-support helper. They check that it resolves a service's image reference from Docker Compose files and fails clearly when the service is missing.

## Key elements
- `describe('composeImage')` with three cases:
  - **Base file lookup:** `composeImage('compose.yaml', 'cache')` must return a fully pinned Redis reference. The format is `docker.io/library/redis:<tag>@sha256:<64 hex>`, so registry, tag and digest are all present.
  - **Overlay-only service:** `composeImage('compose.override.yaml', 'queue')` must return a pinned RabbitMQ reference. The tag must contain `management`, and the reference ends in a `sha256` digest.
  - **Missing service:** `composeImage('compose.yaml', 'no-such-service')` must throw an error matching `no image for the service "no-such-service"`.

## Relationships
- Imports `composeImage` through the `@tests/compose-image` alias. The neighbor `tests/support/compose-image.ts` is the module under test, assuming the alias resolves to it.

## Notes
- The tests pass the file names `compose.yaml` and `compose.override.yaml` to `composeImage`, so they depend on those files defining the `cache` and `queue` services with pinned images.
- The assertions are regex-based. They check the shape of the image reference (pinned by digest, `management` tag variant) rather than exact versions, so routine tag or digest bumps should not break them.
- The tests use globals (`describe`, `it`, `expect`) with no explicit imports, so the test runner must provide them.
