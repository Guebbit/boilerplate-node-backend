---
source: tests/load/browse.js
source_sha256: 6e11fe87db71494bf1aa4c389b2d899144d49c644bc6b9171e0cb4490760ea4c
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T13:18:48.499897+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/load/browse.js

## Purpose
A k6 load-test script for the read path an anonymous visitor's browser hits on first load. Unlike `hit.js` (run via `npm run bench`), which hammers one URL at a flat concurrency and reports numbers, this script ramps load, walks several endpoints, and asserts pass/fail through `thresholds`, so the shell can act on the result.

## Key elements
- `BASE_URL`: read from `__ENV.BASE_URL`, defaulting to `http://localhost:3000`.
- `options.stages`: ramps to 20 virtual users over 20s, holds for 40s, then ramps down to 0 over 10s.
- `options.thresholds`:
  - `http_req_duration`: `p(95)<400`.
  - `http_req_failed`: `rate<0.01`.
  - `checks`: `rate>0.99`.
- Default function: runs two k6 `group`s, each using `check` to assert HTTP 200.
  - `boot`: `GET /config` and `GET /locales`.
  - `dictionary`: `GET /locales/en/dictionary`, which exercises the cached read behind the language picker.

## Relationships
No graph neighbors. The file is self-contained and depends only on k6's `k6/http` module and its `check` and `group` functions. It targets a running API over HTTP at `BASE_URL`.

## Notes
- The thresholds are placeholders set where the API comfortably passes. To seed real ones, start the stack (`npm run start` or the compose stack), run `npm run bench`, read the p95, and set `p(95)` to roughly 1.4x that value. A threshold should catch a regression, not express an ambition.
- It is not meant as a CI gate, because results depend on the machine and a noisy gate gets disabled. Run it by hand against a stack you control, or nightly against a fixed environment.
- Usage: `BASE_URL=http://localhost:3000 npm run bench browse`.
- `VUS` and `DURATION` apply only to `hit.js`. This script's load comes from `stages`.
