---
source: tests/unit/support/compose-image.test.ts
source_sha256: 6fb87d5d5e372e01e2d6e5ec06eb15d8c84eb9a791993a5149d256dd68c90f23
context_sha256: a53492398b1bf2d73e53a3a4d3277d6f5a3858855f88704f3e7b3c0062f71de8
generated_at: 2026-12-14T14:19:03.811275+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/compose-image.test.ts

## Purpose
Unit tests for the `composeImage` test-support helper. They check that it resolves a service's image reference from a Docker Compose file and fails clearly when the service is missing.

## Key elements
- `describe('composeImage')` contains three tests that call `composeImage(file, service)`:
  - **Base file lookup:** `composeImage('compose.yaml', 'cache')` must return a fully pinned Redis reference. The shape is `docker.io/library/redis:<tag>@sha256:<64 hex>`, so tag and digest are both present.
  - **Overlay-only service:** `composeImage('compose.override.yaml', 'queue')` must return a pinned RabbitMQ reference. The tag must contain `management`, and the digest is `@sha256:<64 hex>`.
  - **Missing service:** `composeImage('compose.yaml', 'no-such-service')` must throw an error matching `no image for the service "no-such-service"`.

## Relationships
- Imports `composeImage` from `@tests/compose-image`. This is the module in `tests/support/compose-image.ts`, which holds the implementation under test.
- The test file lives in `tests/unit/support/`, which mirrors the layout of `tests/support/`.

## Notes
- The tests assert on the format of real image references from the repo's compose files. They do not use fixtures.
- Changing the `cache` or `queue` image in those files (for example, unpinning the digest or switching away from the `management` variant) will fail these tests.
- The tests use `describe`/`it`/`expect` as globals with no import, so the test runner provides them.
