---
source: tests/unit/app/server-timeouts.test.ts
source_sha256: 1bf9193da0710bea1be2943964d86a9a64832d2e18eda44cc994971d27cdf514
context_sha256: 66354d437a00e9b879b87bead43d17cb912d5ef95605f654fa189442e49b8caf
generated_at: 2026-12-14T13:35:47.476208+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/server-timeouts.test.ts

## Purpose
Unit tests for `applyServerTimeouts` in `src/app/security.ts`, which sets socket timeouts on the listening HTTP server. The timeouts are the defence against slowloris and slow-POST attacks, which a request-counting rate limiter cannot see. Node's defaults (60s for headers, 300s for the whole request) barely bound those attacks, so this suite pins the chosen values. Without it, a regression to the defaults would go unnoticed by every other suite.

## Key elements
- `serverStub()` returns a stub `Server` with only `headersTimeout`, `requestTimeout` and `keepAliveTimeout`, seeded with Node's defaults (60_000, 300_000, 5000).
- `describe('applyServerTimeouts')` has these cases:
  - **Header bound:** `headersTimeout` becomes `15_000`.
  - **Request bound:** `requestTimeout` becomes `120_000`.
  - **Upload headroom:** `requestTimeout` stays greater than `headersTimeout`. A slow upload of up to `NODE_MAX_UPLOAD_BYTES` needs most of the request window, and a mid-upload 408 is worse than the cost of the connection.
  - **Environment overrides:** `NODE_HTTP_HEADERS_TIMEOUT_MS`, `NODE_HTTP_REQUEST_TIMEOUT_MS` and `NODE_HTTP_KEEP_ALIVE_TIMEOUT_MS` set each bound (3000, 9000, 72_000). Keep-alive is configurable so it can be raised above a proxy's idle timeout.
  - **Invalid values:** `it.each` passes `'0'` for the headers variable and `'soon'` for the request variable. `applyServerTimeouts` must throw an error whose message matches the variable name.

## Relationships
- `@app/security` (`src/app/security.ts`): supplies `applyServerTimeouts`, the function under test.
- `@tests/environment` (`tests/support/environment.ts`): supplies `setEnvironment`, which sets the environment variables for the override and invalid-value cases.
- `@tests/stub` (`tests/support/stub.ts`): supplies `asStub`, which casts the partial object to `Server`.

## Notes
- A value of `0` is the one that must not pass. If honoured, it would mean "no timeout". The test expects it to be refused outright (at boot, by the gate) rather than quietly replaced by the default.
- The stub is seeded with Node's defaults, so the assertions show that the function overwrites them. They do not just read back the values the stub started with.
