---
source: tests/load/browse.js
source_sha256: 6e11fe87db71494bf1aa4c389b2d899144d49c644bc6b9171e0cb4490760ea4c
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T08:43:10.020958+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/load/browse.js

## Purpose
A k6 load-test script for the read path an anonymous visitor's browser hits on first load. Unlike `npm run bench`, which hammers one URL at flat concurrency and reports numbers, this script ramps load, walks several endpoints, and enforces `thresholds` so the result is a pass/fail verdict a shell can act on.

## Key elements
- `BASE_URL`: read from `__ENV.BASE_URL`, defaulting to `http://localhost:3000`.
- `options.stages`: ramp to 20 virtual users over 20s, hold at 20 for 40s, ramp down to 0 over 10s.
- `options.thresholds`:
  - `http_req_duration`: `p(95)<400`
  - `http_req_failed`: `rate<0.01`
  - `checks`: `rate>0.99`
- Default function: each iteration runs two `group`s.
  - `boot`: `GET /config` and `GET /locales`, each checked for status 200.
  - `dictionary`: `GET /locales/en/dictionary`, checked for status 200. This exercises the cached read behind the language picker.

## Relationships
No graph neighbors. It runs under k6 and imports only `k6/http` and `k6`. It is invoked as `BASE_URL=... npm run bench browse`.

## Notes
- The threshold values are placeholders, set where the API comfortably passes. To replace them: start the stack, run `npm run bench`, read the p95, and set `p(95)` to roughly 1.4x that value. The goal is to catch regressions, not to set an ambition.
- It is not meant as a CI gate, because load results are noisy on shared runners. Run it by hand against a stack you control, or nightly against a fixed environment.
- `VUS` and `DURATION` apply only to the other bench script, `hit.js`. This script's load is set by `stages`.
- The ramps exist so that a connection pool that only fails under a rising edge has a chance to fail.
