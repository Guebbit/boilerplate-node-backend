---
source: tests/unit/infrastructure/adapters/pinned-https.test.ts
source_sha256: 0cc106b35e18c2a5d7dbd49757a9c4b4f79a36f8b2729a3312c45acbe478f13e
context_sha256: d01faeb53e32ebee776b40cd610289c98271f793ac542839966be1ef295ed11e
generated_at: 2026-12-14T13:43:26.602573+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/pinned-https.test.ts

## Purpose
Unit tests for `pinnedHttpsRequest`. They check the options it passes to `https.request` and the order it works in. It calls the SSRF guard first, then sends the request to the original host using the guard's pinned `lookup`. `node:https` and the guard's `resolveSafeOutboundTarget` are mocked, so no socket is opened.

## Key elements
- **Mocks**
  - `node:https` is replaced with `{ request: jest.fn() }`.
  - `@infrastructure/adapters/ssrf-guard` keeps its real exports (so `SsrfRefusedError` is the real class). Only `resolveSafeOutboundTarget` is mocked.
- **`pinnedLookup`**: a `jest.fn()` that stands in for the guard's pinned lookup. Tests recognise it by identity in the request options.
- **`response`**: a stub `IncomingMessage` with `statusCode: 204`.
- **`outgoing`**: a `PassThrough` with a mocked `end`, returned as the fake request. `beforeEach` makes `end()` call the `onResponse` callback with `response`, which simulates a server answering once the request is ended.
- **`beforeEach`**: makes the guard resolve `{ hostname: 'hooks.example.test', resolvedAddress: '203.0.113.9', lookup: pinnedLookup }`. `afterEach` calls `jest.clearAllMocks()`.
- **Test cases**
  - **Options:** the guard is called with the URL and the signal. `https.request` gets `hostname`, `port` (default 443), `path` with the query string, `method`, `headers`, `lookup: pinnedLookup` and `signal`.
  - **Port:** an explicit port in the URL (`:8443`) is used.
  - **Headers and body:** the headers are passed through, and the body is passed to `end(body)`.
  - **Response:** the promise resolves to the response object without reading it.
  - **Request error:** an `error` event on the request (`ECONNRESET`) rejects the promise.
  - **Guard refusal:** `SsrfRefusedError` propagates, and `https.request` is never called.

## Relationships
- Tests `pinnedHttpsRequest` from `src/infrastructure/adapters/pinned-https.ts`.
- Uses `resolveSafeOutboundTarget` and `SsrfRefusedError` from `src/infrastructure/adapters/ssrf-guard.ts`. The first is mocked and the second is the real class.
- Imports `asStub` from `tests/support/stub.ts` to build typed partial stubs for the response and the request object.

## Notes
- The request is sent to the original hostname, not the resolved IP. The pin is applied only through the `lookup` option.
- The default `jest.mocked(httpsRequest)` implementation fires the response callback from `end()`. The error test overrides it so that `end()` emits `error` instead.
