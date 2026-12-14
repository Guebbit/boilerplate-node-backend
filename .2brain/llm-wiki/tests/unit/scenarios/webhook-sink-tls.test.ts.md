---
source: tests/unit/scenarios/webhook-sink-tls.test.ts
source_sha256: 29fb61b370b66c7452ab91b3e8e3295b2a4a4362456141200018171c4c783c66
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:19:15.649127+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/webhook-sink-tls.test.ts

## Purpose
Unit tests for the committed TLS fixtures of the demo webhook sink (`scenarios/support/tls/`): a test CA, a leaf certificate and its key. They check the certificate chain itself and perform a real TLS handshake to confirm that a client not trusting the CA refuses the connection. The file also notes that the Cypress sink in the frontend serves the same pair (`scripts/e2e/tls/`), kept identical by a spec-identity check, and that the remake recipe is `scenarios/tools/generate-webhook-sink-tls.ts`.

## Key elements
- `TLS_DIRECTORY`, `ca`, `cert`, `key` — path to the fixtures and the three PEM files (`webhook-sink-ca.pem`, `webhook-sink-cert.pem`, `webhook-sink-key.pem`), read once at module load.
- `RENEWAL_WINDOW_MS` — 30 days; the margin used by the expiry test so a remake is never an emergency.
- `CLIENT_SCRIPT` — a `node -e` script that runs `fetch(argv[1])` and prints either the status code or `refused:<cause code or message>`.
- `startSink()` — starts an HTTPS server using the committed leaf on `127.0.0.1` at a free port, answering 200 `{}` to everything; resolves with the server and its URL.
- `stopSink(server)` — closes the server.
- `callFromFreshProcess(url)` — runs the client script in a child Node process (`execFile` with `process.execPath`) with `NODE_EXTRA_CA_CERTS` set to empty, and returns its stdout.
- `describe('the demo webhook sink fixtures')` with four tests:
  - **Chain**: the leaf is signed by and issued by the CA; the CA is a CA (`ca === true`) and the leaf is not.
  - **Coverage**: the leaf matches IP `127.0.0.1` and hosts `localhost` and `webhook-tester-tls`, but not `example.com`.
  - **Validity**: both leaf and CA are valid more than 30 days beyond the current time.
  - **Handshake**: the sink is started, a fresh-process client calls it, and the result must match `/^refused:/`; the server is always stopped in `finally`.

## Relationships
No graph neighbors. It is self-contained: it reads the PEM files in `scenarios/support/tls/` directly from disk and imports only Node built-ins. Its comments mention a regeneration script and the frontend Cypress copy of the fixtures, but it does not import or call either.

## Notes
- The expiry test depends on the current clock, so it will start failing once a fixture is within 30 days of expiry, which is the intended prompt to regenerate the files.
- The client runs in a separate process so that nothing trusted by the test runner leaks in. `NODE_EXTRA_CA_CERTS` is cleared so the test CA is not trusted.
- The handshake test only asserts that the client refused the connection. It does not check the specific error code.
- The chain test's title says the CA "signs nothing below a leaf", but the assertions only check `ca` flags, signature and issuance.
