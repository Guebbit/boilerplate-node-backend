---
source: scripts/testing/run-prism-smoke-test.ts
source_sha256: b26b5a67a4bd309ab83f338a3fbc4d9f301a86c8c56ec3249260c9310375361d
context_sha256: 11bfc73b07b11f84ad93f441b27715a64fa979fec9ffb529f78301beaba353fb
generated_at: 2026-12-14T10:16:42.862640+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/run-prism-smoke-test.ts

## Purpose
A script (run via `npm run test:prism`) that boots a Prism mock server against `openapi.yaml`, probes one route, and exits 0 or 1. It smoke-tests the API contract rather than the app: Prism serves the spec's own examples, so a passing run means the document is complete enough to mock. It is kept out of the pre-commit gate because it binds a real port. It owns the Prism child process so a failed probe cannot leave a server running.

## Key elements
- `PORT`: Prism's listen port. Defaults to 4010 and can be overridden with `PRISM_PORT`.
- `PROBE`: the route requested. Defaults to `/` and can be overridden with `PRISM_PROBE`. `/` belongs to no module, so it is present on every tier. It is also the route whose body Prism generates from a `$ref`'d schema.
- `BOOT_TIMEOUT_MS`: 30 seconds allowed for Prism to become reachable.
- `prism`: the child process, spawned as `prism mock openapi.yaml --errors --port <PORT>` with `cwd` set to `REPO_ROOT`. `--errors` makes Prism reject requests that violate the spec. stdout and stderr are piped and accumulated into `output`, which is shown only on failure.
- `stop()`: sends SIGTERM to Prism if it is still running.
- `finish(code, message)`: stops Prism, logs the outcome (`info` on success, `error` on failure), prints Prism's captured output on failure, and exits.
- `waitForBoot()`: polls `fetch` against `http://127.0.0.1:<PORT><PROBE>` every 250 ms until it gets a response. It returns that first response, which is the test result, so there is no second probe. If the deadline passes, it calls `finish(1, ...)`.
- `main()`: awaits `waitForBoot()`, fails on a non-2xx status, and otherwise reports success.

## Relationships
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, the working directory for the spawned `prism` process.
- `scripts/fail-script.ts`: `failScript` is attached as the catch handler for `main()`, so an unexpected rejection is reported through it.

## Notes
- Prism is shut down on every exit path. `stop` is registered on the process `exit` event, and SIGINT triggers `process.exit(130)`, so `exit` still runs.
- Two Prism events end the run as failures. A spawn `error` (the binary is missing) prints a hint to install `@stoplight/prism-cli`. A non-zero `exit` before the probe answers reports "server exited early". Only a non-zero exit code is treated as early exit.
- The 30-second timeout message hardcodes "30s" instead of using `BOOT_TIMEOUT_MS`.
- `main()` is wrapped in a function because the package is CommonJS and esbuild rejects top-level `await`.
- Requires the `prism` binary on `PATH`.
