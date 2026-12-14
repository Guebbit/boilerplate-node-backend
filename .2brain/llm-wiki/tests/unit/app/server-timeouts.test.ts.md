---
source: tests/unit/app/server-timeouts.test.ts
source_sha256: 1bf9193da0710bea1be2943964d86a9a64832d2e18eda44cc994971d27cdf514
context_sha256: 66354d437a00e9b879b87bead43d17cb912d5ef95605f654fa189442e49b8caf
generated_at: 2026-12-14T08:54:25.041859+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/server-timeouts.test.ts

## Purpose
Unit tests for `applyServerTimeouts` in `src/app/security.ts`, which sets socket timeouts on the listening HTTP server. These timeouts are the only defence against slowloris and slow-POST attacks, because the rate limiter counts requests and cannot see them. Node's defaults (60s headers, 300s request) barely bound those attacks, so a regression to the defaults would not show up in any other suite.

## Key elements
- `serverStub()`: builds a `Server` stub with only `headersTimeout` (60,000), `requestTimeout` (300,000) and `keepAliveTimeout` (5,000), seeded with Node's defaults. It is built with `asStub<Server>`.
- Default-value tests: with no environment overrides, `headersTimeout` is 15,000 ms and `requestTimeout` is 120,000 ms.
- Ordering test: `requestTimeout` must be greater than `headersTimeout`. This leaves room for slow uploads up to `NODE_MAX_UPLOAD_BYTES`, because a 408 mid-upload is worse than the cost of keeping the connection.
- Environment override test: `NODE_HTTP_HEADERS_TIMEOUT_MS`, `NODE_HTTP_REQUEST_TIMEOUT_MS` and `NODE_HTTP_KEEP_ALIVE_TIMEOUT_MS` are each read and applied (3000, 9000, 72,000).
- Rejection test (`it.each`): `'0'` for the headers variable and `'soon'` for the request variable make `applyServerTimeouts` throw an error whose message matches the variable name.

## Relationships
- `src/app/security.ts`: provides `applyServerTimeouts`, the function under test.
- `tests/support/environment.ts`: provides `setEnvironment`, which sets the `NODE_HTTP_*_TIMEOUT_MS` variables per test.
- `tests/support/stub.ts`: provides `asStub`, which types the partial server object as a `Server`.

## Notes
- A value of `0` must be refused, not honoured and not replaced with the default. The tests say that Node would treat `0` as "no timeout", and that the gate refuses it at boot.
- The keep-alive timeout is configurable so it can be raised above a proxy's idle timeout. The test uses 72,000 ms.
- The tests import via the aliases `@app/*` and `@tests/*`. The latter resolves to `tests/support/...` for the neighbouring helpers.
