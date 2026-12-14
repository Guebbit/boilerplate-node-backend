---
source: scripts/testing/run-prism-smoke-test.ts
source_sha256: b26b5a67a4bd309ab83f338a3fbc4d9f301a86c8c56ec3249260c9310375361d
context_sha256: 11bfc73b07b11f84ad93f441b27715a64fa979fec9ffb529f78301beaba353fb
generated_at: 2026-12-14T07:27:05.614254+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/run-prism-smoke-test.ts

## Purpose
A script (`npm run test:prism`) that starts a Prism mock server against `openapi.yaml`, probes one route, and exits 0 or 1. Prism serves the spec's own examples, so a passing run shows the OpenAPI document is complete enough to mock, which makes this a contract smoke test rather than an app test. It is kept out of the pre-commit gate because it binds a real port.

## Key elements
- `PORT`: Listening port, from `PRISM_PORT` or `4010`.
- `PROBE`: Route requested, from `PRISM_PROBE` or `/`. The code comment says `/` belongs to no module and is the route whose body Prism generates from a `$ref`'d schema.
- `BOOT_TIMEOUT_MS`: 30 s budget for Prism to become answerable.
- `prism`: Child process from `spawn('prism', ['mock', 'openapi.yaml', '--errors', '--port', PORT])`. It runs with `cwd: REPO_ROOT` and piped stdout/stderr. `--errors` makes Prism reject requests that violate the spec.
- `output`: Buffer of everything Prism printed, shown only on failure.
- `stop()`: Sends `SIGTERM` to Prism if it is still running. It is registered on the process `exit` event, and `SIGINT` exits with code 130, so the server is cleaned up however the script ends.
- `finish(code, message)`: Stops Prism, logs the outcome (Prism's output too on failure), and calls `process.exit`.
- `waitForBoot()`: Polls `fetch` against `http://127.0.0.1:PORT/PROBE` every 250 ms until it gets a response. It returns that first response, so the probe is not repeated. It fails via `finish` after the timeout.
- `main()`: Awaits the boot response, fails unless `response.ok` (2xx), and otherwise reports success.

## Relationships
- `scripts/modules-on-disk.ts`: Supplies `REPO_ROOT`, used as Prism's working directory so the relative spec path resolves.
- `scripts/fail-script.ts`: Supplies `failScript`, attached as `main().catch(failScript)` for unexpected errors.

## Notes
- Failure paths: a spawn error (the message suggests `@stoplight/prism-cli` may not be installed), Prism exiting with a non-zero code before the probe answers, no connection within 30 s, and a non-2xx probe response.
- `main` is an async wrapper because the package is CommonJS and esbuild rejects top-level await.
- Setting `PRISM_PORT` avoids failures when port 4010 is busy.
- The timeout message hardcodes "30s" and does not follow `BOOT_TIMEOUT_MS`.
