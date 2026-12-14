---
source: tests/unit/infrastructure/adapters/remote-image.test.ts
source_sha256: ce34db3ff136611a4b3d66135cc0114632a682b2bd4f021198a2aa375cfda7c8
context_sha256: f682b550e20ea8b142551daa2760320d76de880d855a4b21b7230d76dca5d608
generated_at: 2026-12-14T09:01:37.168118+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/remote-image.test.ts

## Purpose
Unit tests for `rehostRemoteImage`, which downloads a remote picture (e.g. an avatar), stages it, and digests it into two local URLs. The file's header says re-hosting is meant to be best-effort so a signup never fails over an avatar. The tests mock the network, the SSRF guard's resolver, the image store and the digest pipeline, so the download-then-digest wiring is checked without a socket.

## Key elements
- **Module mocks**: `node:https` (`request`), `ssrf-guard` (real module spread, with only `resolveSafeOutboundTarget` replaced), `image.worker` (`digestQuarantinedImage`), and `image-store` (`imageStore.quarantine` / `removeQuarantined`).
- **`staging`**: a temp directory from `mkdtempSync`, set as `NODE_UPLOAD_STAGING_PATH` so tests never write to the real staging directory. It is removed in `afterAll`.
- **`STORED`**: the fake digest result (`imageUrl` and `thumbnailUrl`).
- **`serveResponse(statusCode, chunks)`**: makes the mocked `https.request` answer with a `PassThrough`-based fake response. The response is delivered when the request's `end()` is called, and the body chunks are written in order.
- **`beforeEach` / `afterEach` / `afterAll`**: set the environment, give the guard a fake target (`203.0.113.9` for `avatars.example.test`), give the store and digest success values, and clear mocks after each test.
- **Test cases** in `describe('rehostRemoteImage')`:
  - An absent URL resolves to `undefined`.
  - A table of bad URLs (plaintext `http`, embedded credentials, loopback literal, private literal, non-URL) rejects with `SsrfRefusedError`. These run against the real guard implementation.
  - Happy path: the request is pinned to the guard's address with the URL's path and query (`/u/1?s=64`), port 443 and `GET`. The result equals `STORED`, quarantine is called once, `digestQuarantinedImage` is called with `('quarantine-key.img', 'quarantine-key')`, and the quarantined copy is removed.
  - A non-200 status (302) rejects with `Remote image answered 302.` and no digest happens.
  - A body over 5 MiB (`5 * 1024 * 1024 + 1` bytes) rejects with `/longer than/` and nothing is quarantined.
  - A digest failure rejects with the digest's error and still removes the quarantined copy.

## Relationships
- Tests `src/infrastructure/adapters/remote-image.ts` (`rehostRemoteImage`).
- `ssrf-guard.ts`: imports `SsrfRefusedError` and `resolveSafeOutboundTarget`. The resolver is mocked by default and switched to the real implementation for the URL-rejection cases.
- `image-store.ts`: `imageStore` is fully mocked.
- `image.worker.ts`: `digestQuarantinedImage` is mocked.
- `tests/support/stub.ts`: `asStub` casts the fake response and request objects to their real types.
- `tests/support/environment.ts`: `setEnvironment`, imported through the `@tests/environment` alias, sets and clears `NODE_UPLOAD_STAGING_PATH`.
- `scripts/docs/generate-role-matrix.ts` is a graph neighbor, but this file shows no direct interaction with it.

## Notes
- The header comment says failures resolve to `undefined`, but every failure test here asserts a rejection (`rejects.toThrow`). Only the absent-URL case resolves to `undefined`. Treat the assertions as the actual behavior of `rehostRemoteImage`, or as a sign the comment is stale.
- `asStub` is imported by relative path while `setEnvironment` uses the `@tests/environment` alias.
