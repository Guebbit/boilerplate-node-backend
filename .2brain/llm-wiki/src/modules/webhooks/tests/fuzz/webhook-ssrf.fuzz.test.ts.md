---
source: src/modules/webhooks/tests/fuzz/webhook-ssrf.fuzz.test.ts
source_sha256: 5b9f4c14687205c5d64c8bb24346c516bf110e3e349eb509b264692b47d8733d
context_sha256: aa2cc84568efdc2bcfe8abf1ac5fd79c2cab38a2ea274ffee3c5e43eaeabd7b2
generated_at: 2026-12-14T12:42:18.348776+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/fuzz/webhook-ssrf.fuzz.test.ts

## Purpose
Jest suite covering the SSRF-adjacent behaviour that belongs to `deliverWebhook` itself: the shared timeout budget, refusal to follow redirects, the https-only handling of exempted demo hosts, and port restrictions. It also checks that `durationMs` stays non-negative. The generic guard's hostile-URL table is deliberately kept in `tests/fuzz/ssrf-guard.fuzz.test.ts`, so deleting the `webhooks` module doesn't delete the guard's only tests.

## Key elements
- **Module mocks**
  - `node:dns/promises` is mocked (`resolve4`/`resolve6`) so DNS results are deterministic.
  - `node:https` is mocked (`request`), so no real socket is opened.
- **`mockDns(v4, v6?)`** makes `resolve4`/`resolve6` resolve with the given addresses or reject with the given `Error`. The v6 default is a rejected `ENODATA`.
- **`beforeEach`** resets both DNS mocks.
- **Timeout test** has both resolvers never settle and uses `timeoutMs: 50`. It expects a failure matching `/timed out/i` and no `httpsRequest` call. This shows DNS resolution and the POST share one budget.
- **Redirect test** has a fake `EventEmitter`-based response with status 302. It expects exactly one request, `success: false`, `statusCode: 302` and an error matching `/redirect/i`.
- **Exempted demo host tests** register `https://127.0.0.1:8443` and `http://127.0.0.1:8080` through `registerSsrfExemptOrigin`, and call `clearSsrfExemptOrigins` in `afterEach`.
  - The https URL is delivered via `node:https` and succeeds.
  - The http URL fails with `'This URL cannot receive webhooks.'` and no connection is opened.
- **Port test** uses `it.each([22, 5432, 6379])` against `https://port-probe.example.test:<port>`. It expects no request and `success: false`.
- **Monotonic clock test** makes `Date.now` step backwards by an hour on every read. It expects `durationMs` to be a non-negative integer. `jest.restoreAllMocks()` runs in `afterEach`.

## Relationships
- Tests `deliverWebhook` from `src/modules/webhooks/transport/webhook-delivery.ts`. It calls it with `url`, `secrets`, `eventId`, `payload` and an optional `timeoutMs`. It asserts on `success`, `error`, `statusCode` and `durationMs`.
- Uses `registerSsrfExemptOrigin` and `clearSsrfExemptOrigins` from `src/infrastructure/adapters/ssrf-exemptions.ts` to set up and tear down the origin exemptions for the demo-host tests. The origins registered include the port.

## Notes
- The fake `response` and `outgoing` objects are `EventEmitter`s, not `EventTarget`s, because they stand in for Node's HTTP `IncomingMessage` and `ClientRequest`. The lint rule `unicorn/prefer-event-target` is disabled on those lines.
- `httpsRequest` mock implementations are not reset between tests. The tests that assert "not called" use `mockClear()` (and the timeout test does not), so the assertions depend on test order and on those clears.
- The port test sets no assertion on the error text. It checks only that nothing is requested and `success` is false.
