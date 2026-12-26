---
source: docker/dependency-drill.sh
source_sha256: 53269b38329a8c341dab626ed87cc829a51f4100336f14016b9087e8593a38a7
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:24:09.103260+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/dependency-drill.sh

## Purpose
An end-to-end drill that shows what the app does while one of its backing services is down. It runs on the real production compose file with a throwaway client and a mailpit sink in place of a mail server. It tests four services in turn: `database`, `cache`, `queue` and `limits` (the rate-limit Redis). Anything unexpected is recorded as a FINDING for the owner to card, never auto-fixed, and the drill then exits 1. Run it with `npm run dependency:drill`. The docs are in `docs/operate/dependency-drill.md`.

## Key elements
Per-service sequence in `drill()`:
1. **Baseline:** `/readyz` is 200, a read returns 404 `LOCALE_LANGUAGE_NOT_FOUND`, and a signup returns 201.
2. **Stopped:** the service container is stopped.
   - `/readyz` is 503 for the database only. For the other three it stays 200.
   - A read and a write must each answer inside the budget. The database gives 503. The others give 404 for the read and 2xx for the write.
3. **Started again:** `/readyz` returns to 200, and a mail queued while the service was down must reach the sink. A new signup after the restart is also checked.

Helpers and config:
- **Config:** `ENGINE` (default `podman`), `PROJECT` (`boilerplate-dependency-drill-$$`), `PORT` (3997), `MAIL_UI_PORT` (3998) and `IMAGE`. `RECOVERY_SECONDS` defaults to 180 and `ANSWER_BUDGET_MS` is 6000 (the 5 s server-selection limit plus 1 s).
- **`MAILPIT_IMAGE`:** parsed from the development compose override with `sed`, so there is no second image pin.
- **`step`, `die`, `finding`:**
  - `step` prints a heading.
  - `die` aborts because the drill itself is broken.
  - `finding` records an app surprise and carries on.
- **`cleanup`** (an `EXIT` trap):
  - It removes the stack, volumes, drill image, project containers and temp dir.
  - It prints PASSED, the list of findings, or "DID NOT PASS".
  - Setting `DEPENDENCY_DRILL_KEEP` skips the teardown.
- **`compose`:** wraps `$ENGINE compose` with the base and production compose files plus a generated overlay in the temp dir. It reads the per-run client's env file.
- **`call`:** a curl wrapper that sets `status` and `millis` and leaves the body and headers in the temp dir. It sends `$TOKEN` as a bearer credential when set. A call with no answer in 30 s is status 000.
- **`read_messages`:** reads the messages of a nonexistent locale (`qaa-x-drill$READS`), so neither the response cache nor a stored result can hide a database outage.
- **`signup`:** posts a signup for a unique address and sets `email`.
- **`mails_for`, `wait_mail`:** query the mailpit API and wait for a mail to arrive.
- **`wait_readyz`:** polls `/readyz` for an expected status.
- **`expect_answer`:** checks a status (an exact code or `2xx`) and the time budget.
- **`fallback_total`:** sums `rate_limit_store_fallback_total` for `signup-*` namespaces from `/observability/metrics`. It authenticates with the client's `metrics_token` secret.
- **`container_of`:** delegates to `drill_container_of` from the sourced drill library.

Extra checks for `limits`:
- `rate_limit_store_fallback_total` must rise while the service is down, which shows budgets counting in process memory.
- The drill later sets the note-create budget to 3 with the Redis down again. Four note creates by one signed-in editor must answer 201, 201, 201 and 429 with a `Retry-After`. The account is given the `editor` role by hand, plus the authenticator mark that passes the staff-role gate (`docs/modules/account-two-factor.md`).

## Relationships
- It sources a shared drill library script (`drill-lib.sh`) for `drill_container_of` and `drill_remove_project`.
- It reads the development compose override to find the mailpit image, and runs against the base and production compose files.
- Per-run client directories are created under `clients/`, which is gitignored.
- The graph lists no neighbors for this file.

## Notes
- A held signup (account created, mail queued) is expected when the cache, queue or limiter is down. The database has no writes to hold, so it answers 503.
- Findings do not stop the drill. It runs on and fails at the end. `die` is only for a broken drill, such as a failed baseline.
- Containers carry `crew=boilerplate` so leftovers can be traced to an owner.
- The default engine is podman and can be changed with `CONTAINER_ENGINE`. The ports, and the recovery timeout, can also be set through `DEPENDENCY_DRILL_*` variables.
- The file's later parts, such as stack setup and the main run, are not covered here.
