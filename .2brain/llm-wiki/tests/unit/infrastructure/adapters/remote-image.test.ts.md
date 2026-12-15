---
source: tests/unit/infrastructure/adapters/remote-image.test.ts
source_sha256: ce34db3ff136611a4b3d66135cc0114632a682b2bd4f021198a2aa375cfda7c8
context_sha256: 2c2c8e36759758d55c2b44ad2da09b73a7b11793624becced9341d09cb72eaa8
generated_at: 2026-12-14T13:43:59.644865+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/remote-image.test.ts

## Purpose
Unit tests for `rehostRemoteImage`, which downloads a remote picture (e.g. an avatar), digests it, and returns local URLs. The header describes the feature as best-effort. The tests mock the network and the digest pipeline, so the download-then-digest wiring is checked without a socket.

## Key elements
- **Module mocks**:
  - `node:https` is replaced with `{ request: jest.fn() }`.
  - `resolveSafeOutboundTarget` is mocked. The rest of `ssrf-guard` stays real, including `SsrfRefusedError`.
  - `digestQuarantinedImage` is mocked.
  - `imageStore` is replaced with mocked `quarantine` and `removeQuarantined`.
- **`staging`**: a temp directory from `mkdtempSync`. It is set as `NODE_UPLOAD_STAGING_PATH` through `setEnvironment`, so tests never write to the real staging directory. `afterAll` unsets the variable and removes the directory.
- **`STORED`**: the fixed `{ imageUrl, thumbnailUrl }` result the mocked digest returns.
- **`serveResponse(statusCode, chunks)`**: makes the mocked `https.request` answer with a `PassThrough`-based fake response. The response is delivered when the request's `end()` is called, and then the chunks are written.
- **`beforeEach`**: sets up the default happy-path mocks. The guard resolves to `203.0.113.9` for `avatars.example.test`, quarantine returns `quarantine-key.img`, removal returns `true`, and the digest returns `STORED`. `afterEach` calls `jest.clearAllMocks()`.
- **Test cases** (`describe('rehostRemoteImage')`):
  - An undefined URL resolves to `undefined`.
  - A table of bad inputs rejects with `SsrfRefusedError`: plaintext http, URL credentials, loopback literal, private literal, and a non-URL. These tests swap in the real guard implementation, so refusal happens before any DNS lookup.
  - The happy path:
    - The result equals `STORED`.
    - `https.request` is called with the pinned hostname, port 443, the path plus query, and method GET.
    - `quarantine` is called once.
    - `digestQuarantinedImage` is called with `('quarantine-key.img', 'quarantine-key')`.
    - `removeQuarantined` is called afterwards.
  - A non-200 status (302) rejects with `Remote image answered 302.`, and no digest runs.
  - A body of 5 MiB + 1 byte rejects with `/longer than/`, and nothing is quarantined.
  - A digest failure rejects with its error, and the quarantined copy is still removed.

## Relationships
- `src/infrastructure/adapters/remote-image.ts`: the unit under test (`rehostRemoteImage`).
- `src/infrastructure/adapters/ssrf-guard.ts`: `resolveSafeOutboundTarget` is mocked for most tests and restored to the real implementation for the rejection table. `SsrfRefusedError` is used for assertions.
- `src/infrastructure/adapters/image.worker.ts`: `digestQuarantinedImage` is mocked.
- `src/infrastructure/adapters/image-store.ts`: the `imageStore` export is mocked, and its `quarantine` and `removeQuarantined` functions are asserted on.
- `tests/support/stub.ts`: `asStub` casts the fake response and request objects to their real types.
- `tests/support/environment.ts`: `setEnvironment` is imported through the `@tests/environment` alias and sets the staging path.

## Notes
- The file header says failures answer `undefined`, but the tests assert that refusals and failures reject (`rejects.toThrow`). Only an absent URL resolves to `undefined`. Trust the assertions over the header.
- The fake request answers inside `end()`, which mirrors a real request where the response follows the request.
- The fake response is a real stream, so `destroy(error)` surfaces errors the way `IncomingMessage` does.
