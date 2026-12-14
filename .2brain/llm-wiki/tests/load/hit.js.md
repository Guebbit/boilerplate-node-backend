---
source: tests/load/hit.js
source_sha256: 75be3725f335df2146e8281f128f7dd9218efb539aae6a32ba1b63b2d2ec2f8a
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T08:43:18.110898+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/load/hit.js

## Purpose
A k6 script for a quick "how fast is this endpoint" check, run via `npm run bench`. It hits a single URL with a constant number of virtual users and lets k6 print its standard summary (throughput, latency percentiles, failed-request rate). It defines no thresholds, so it reports results without pass/fail judgement.

## Key elements
- `TARGET`: the URL, built from `BASE_URL` (default `http://localhost:3000`) plus `TARGET_PATH` (default `/config`).
- `TOKEN`: optional bearer token from the environment.
- `options`: constant load, with `vus` from `VUS` (default 20) and `duration` from `DURATION` (default `30s`).
- default function: sends `GET` to `TARGET`, adding an `Authorization: Bearer <TOKEN>` header when `TOKEN` is set. It runs a `check` named "answers 2xx" that passes for status 200–299.

## Relationships
No graph neighbors; the file is self-contained and imports only k6's built-in `k6/http` and `k6`. It is invoked through the `npm run bench` script, which passes the environment variables through.

## Notes
- Usage: `npm run bench` hits `/config`, `npm run bench hit /notes` hits another path on the same host, and `TOKEN=<access token> npm run bench hit /notes` adds auth.
- The `check` only records pass/fail in the k6 output. With no thresholds, a failing check does not fail the run.
- The header comment contrasts it with `browse.js`, which ramps load, walks a journey and asserts.
- The header suggests `npx autocannon -c 20 -d 30 -l <url>` as a lighter alternative that needs no container.
