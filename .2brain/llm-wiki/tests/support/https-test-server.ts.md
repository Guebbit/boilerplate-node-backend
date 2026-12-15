---
source: tests/support/https-test-server.ts
source_sha256: 45c08cf98ddc2556c16277e93bf1a90eb23ba5549299e4dc93c84904427c989a
context_sha256: 44f695ba2b0b99fe9bd06f07ee4451796122281f606e3c490434ab0216069c17
generated_at: 2026-12-14T13:27:17.957702+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/https-test-server.ts

## Purpose
Starts a real, local HTTPS listener that a test creates and stops itself. It lets the webhooks module's integration suite prove a delivery arrived signed, without using the compose `webhook-tester` service. It serves a committed, throwaway self-signed `localhost` / `127.0.0.1` certificate from `fixtures/localhost-test-{cert,key}.pem`, so no suite needs `openssl`.

## Key elements
- `TEST_CA_CERT` (`Buffer`): the fixture certificate. A caller injects it as the `ca` entry in a `node:https` mock so the client trusts the server.
- `CapturedRequest`: one received request, with Node-parsed lower-cased `headers` and the raw unparsed `body` string. A test can check a signature over the raw body.
- `HttpsTestServer`: the handle returned to the test.
  - `url`: `https://127.0.0.1:<port>`.
  - `requests()`: a copy of the captured requests, oldest first.
  - `close()`: stops the server and returns a promise.
- `startHttpsTestServer(respond, credentials?)`: starts an HTTPS server on an OS-assigned port (port 0) bound to `127.0.0.1`.
  - It reads each request body fully and records it as a `CapturedRequest`.
  - It then calls `respond(response)` so the caller decides the status and body.
  - `credentials` defaults to the fixture `localhost` key and cert.
- `readBody` (internal): collects the request stream into a UTF-8 string.

## Relationships
- `src/modules/webhooks/tests/integration/delivery.test.ts` is the reference usage. It mocks `node:https` with `TEST_CA_CERT` and also mocks the ssrf-guard, as described in this file's docblock.
- `tests/support/webhook-receiver.ts` is a graph neighbor, but this file's content shows no direct interaction with it.

## Notes
- `NODE_TLS_REJECT_UNAUTHORIZED=0` does not work inside a suite. Node reads it at bootstrap, before a test file's top-level code runs. The working approach is to inject `ca` per request through a `jest.mock('node:https', ...)` wrapper around `request`.
- The server listens on loopback, which the real ssrf-guard always refuses. Delivery tests therefore need a separate ssrf-guard mock. That mock is unrelated to TLS.
- `respond` is called once per request, so a closure can answer differently attempt to attempt, for example in a retry test.
- If a request errors mid-body, the response socket is destroyed and the request is not captured.
- `startHttpsTestServer` rejects if the server errors or does not bind to a TCP port.
