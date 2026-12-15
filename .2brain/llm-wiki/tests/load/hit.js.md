---
source: tests/load/hit.js
source_sha256: 75be3725f335df2146e8281f128f7dd9218efb539aae6a32ba1b63b2d2ec2f8a
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T13:19:00.283552+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/load/hit.js

## Purpose
A k6 load-test script for the quick "how fast is this endpoint" check behind `npm run bench`. It hits a single URL at a constant number of virtual users and prints k6's standard summary (throughput, latency percentiles, failed-request rate). It defines no thresholds, so it reports results and does not pass or fail them.

## Key elements
- `TARGET`: the URL to hit, built as `BASE_URL` + `TARGET_PATH`. These default to `http://localhost:3000` and `/config`.
- `TOKEN`: optional bearer token from the environment.
- `options`: constant load, with `vus` from `VUS` (default 20) and `duration` from `DURATION` (default `30s`).
- Default function (run per iteration by each VU):
  - Sends `GET TARGET`. It adds an `Authorization: Bearer <TOKEN>` header only when `TOKEN` is set.
  - Runs a k6 `check` named `answers 2xx`, which passes for status 200–299.

## Relationships
No graph neighbors. The file is self-contained and imports only the k6 built-ins `k6/http` and `k6`. Its header says the npm script passes the environment variables through.

## Notes
- Usage: `npm run bench` (GET `/config`), `npm run bench hit /notes` for another path on the same host, or `TOKEN=<token> npm run bench hit /notes` for routes that need a session.
- The header says the default host is `http://localhost:$NODE_PORT`, with 3000 when unset. The code itself falls back only to a hard-coded `http://localhost:3000` and does not read `NODE_PORT`. Any `NODE_PORT` handling would have to happen in the npm script that sets `BASE_URL`.
- The `check` only records a pass rate in the summary. It does not abort the run or fail it.
- The header suggests `npx autocannon -c 20 -d 30 -l <url>` as a lighter alternative when no container is available.
