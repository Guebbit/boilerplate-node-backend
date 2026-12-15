---
source: tests/unit/scenarios/webhook-sink-tls.test.ts
source_sha256: 29fb61b370b66c7452ab91b3e8e3295b2a4a4362456141200018171c4c783c66
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T14:04:25.225534+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/webhook-sink-tls.test.ts

## Purpose
Unit tests for the committed TLS fixtures used by the demo webhook sink (`scenarios/support/tls/`): a test CA, a leaf certificate and its key. It checks the certificate chain, the hostnames and IPs the leaf covers, and how long the certs remain valid. It also does a real TLS handshake to confirm a client that doesn't trust the CA refuses the sink. The module doc says the fixtures are remade with `scenarios/tools/generate-webhook-sink-tls.ts`, and that the frontend's Cypress sink serves the same pair from `scripts/e2e/tls/`, kept identical by a spec-identity check.

## Key elements
- `TLS_DIRECTORY`, `ca`, `cert`, `key`: the path to the fixtures and their contents (`webhook-sink-ca.pem`, `webhook-sink-cert.pem`, `webhook-sink-key.pem`), read synchronously at load.
- `RENEWAL_WINDOW_MS`: 30 days. Certs must stay valid beyond this window, so the expiry warning fires a month early.
- `CLIENT_SCRIPT`: a `node -e` script that runs `fetch(argv[1])`. It prints the HTTP status, or `refused:<cause code or message>` on failure.
- `startSink()`: starts an HTTPS server using the committed `cert` and `key` on a free `127.0.0.1` port. It answers 200 with `{}` to everything and returns `{ server, url }`.
- `stopSink(server)`: closes the server.
- `callFromFreshProcess(url)`: runs `CLIENT_SCRIPT` in a child Node process (`execFile`) with `NODE_EXTRA_CA_CERTS` set to `''`, so nothing the test process trusts leaks in. It returns stdout.
- Tests in `describe('the demo webhook sink fixtures')`:
  - **Chain**: the leaf verifies against the CA's public key and `checkIssued` is true. The CA has `ca === true` and the leaf has `ca === false`.
  - **Coverage**: the leaf matches IP `127.0.0.1` and hosts `localhost` and `webhook-tester-tls`, but not `example.com`.
  - **Validity**: both the leaf's and the CA's `validTo` are more than 30 days away.
  - **Handshake**: a fresh process calling the sink must resolve to a string starting with `refused:`.

## Relationships
This file has no graph neighbors and imports only Node built-ins. It reads the PEM files in `scenarios/support/tls/` directly from disk. Its documentation mentions a remake script and the Cypress copy of the pair, but it neither imports nor runs either of them.

## Notes
- The validity test depends on the current date. It will start failing once a cert is within 30 days of expiry, which is the intended prompt to regenerate the fixtures.
- The handshake test only asserts a `refused:` prefix, not a specific error code.
- The test file uses `describe`, `it` and `expect` without importing them, so they come from the test runner's globals.
