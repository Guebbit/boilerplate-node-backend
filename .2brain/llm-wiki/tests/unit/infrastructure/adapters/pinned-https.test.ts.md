---
source: tests/unit/infrastructure/adapters/pinned-https.test.ts
source_sha256: 0cc106b35e18c2a5d7dbd49757a9c4b4f79a36f8b2729a3312c45acbe478f13e
context_sha256: d01faeb53e32ebee776b40cd610289c98271f793ac542839966be1ef295ed11e
generated_at: 2026-12-14T09:01:11.778524+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/pinned-https.test.ts

## Purpose
Unit tests for `pinnedHttpsRequest`. They verify the order of operations (the SSRF guard runs first, then an HTTPS request goes to the original host using the guard's pinned `lookup`) and the options passed to `node:https`. `node:https` and the guard are mocked, so no sockets are opened.

## Key elements
- **Mocks**
  - `jest.mock('node:https')` replaces `request` with `jest.fn()`.
  - `jest.mock` on `ssrf-guard` spreads the actual module and overrides only `resolveSafeOutboundTarget`. Real exports such as `SsrfRefusedError` stay available.
- **`pinnedLookup`**: a `jest.fn()` returned by the mocked guard as `lookup`. Tests recognise it by identity in the request options.
- **`response`**: a stub `IncomingMessage` with `statusCode: 204`, made with `asStub`.
- **`outgoing`**: a `PassThrough` with a mocked `end`. In `beforeEach`, `end` invokes the `https.request` response callback with `response`, which imitates a server answering once the request is ended.
- **`beforeEach`/`afterEach`**: set up the guard to resolve `hooks.example.test` → `203.0.113.9` with `pinnedLookup`, wire up `outgoing`, and call `jest.clearAllMocks()` afterwards.
- **Test cases**
  - The guard is called with the URL and the signal. `httpsRequest` receives `hostname` (the original host, not the resolved IP), `port: 443` by default, `path` including the query string, `method`, `headers`, `lookup: pinnedLookup` and `signal`.
  - An explicit URL port (`:8443`) is used.
  - Headers are passed through, and the body is written via `end('{"a":1}')`.
  - The promise resolves with the response object itself, without reading it.
  - A request `error` event (`ECONNRESET`) rejects the promise.
  - When the guard rejects with `SsrfRefusedError`, the promise rejects with it and `httpsRequest` is never called.

## Relationships
- `src/infrastructure/adapters/pinned-https.ts`: the unit under test (`pinnedHttpsRequest`).
- `src/infrastructure/adapters/ssrf-guard.ts`: `resolveSafeOutboundTarget` is mocked and `SsrfRefusedError` is used as the real class. The test constructs it with `('unsafe-address', 'resolves to a private range')`.
- `tests/support/stub.ts`: provides `asStub`, used to cast partial objects to `IncomingMessage` and to the return type of `httpsRequest`.

## Notes
- `https.request` is mocked per test, and the response callback fires from `end()`. A mock that never calls `end()` would leave the promise pending.
- The error test replaces the mock so that `end()` emits `error` on the request stream.
- `headers` is expected to be `undefined` in the options when none are given.
