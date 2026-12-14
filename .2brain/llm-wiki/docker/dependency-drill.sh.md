---
source: docker/dependency-drill.sh
generated_at: 2026-12-14T06:50:10.784695+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/dependency-drill.sh

## Purpose
An end-to-end drill that shows what the app does while one of its backing services is down. It runs on the real production compose file with a throwaway client. For `database`, `cache`, `queue` and `limits` (the rate-limit Redis), one at a time, it checks `/readyz`, a read (`GET /notes`) and a write (`POST /notes`) at baseline, while the service is stopped, and after it restarts. It then checks that the note-create budget still refuses with the rate-limit store down. Unexpected behavior is reported as a FINDING for the owner to review, never auto-fixed, and the script exits 1. Run it with `npm run dependency:drill`.

## Key elements
- **Setup**: `drill_make_client` creates a client under `clients/$PROJECT` (gitignored). It gets a generated admin key (`NODE_ADMIN_KEY`) and an SMTP host of `smtp.invalid`, so no mail leaves the drill. `drill_overlay` builds a compose overlay that adds the `crew=boilerplate` labels. `compose build app` builds the image, then `docker/deploy.sh` boots the stack.
- `compose()`: runs `$ENGINE compose` with the client's `.env`, `compose.yaml`, `compose.production.yaml` and the overlay, under a per-PID project name.
- `call` / `read_notes` / `write_note`: curl wrappers that send the admin key as a Bearer token. They set `status` and `millis`, and leave the response body in `$TMP/body` and the headers in `$TMP/headers`. A call that gets no answer in 30 s is status `000`.
- `wait_readyz`: polls `/readyz` until it returns the wanted status. The default timeout is `RECOVERY_SECONDS`, 180 s unless overridden.
- `expect_answer`: checks the status (`2xx` matches on the first digit) and that the call finished within `ANSWER_BUDGET_MS` (6000 ms). A mismatch records a finding.
- `drill <service> <ready_down>`: runs baseline, stop, and start-again phases for one service. Baseline failures call `die`, which means the drill itself is broken. Failures after that become findings.
  - **Database down**: expects `/readyz` 503, and 503 on both the read and the write.
  - **Other services down**: expects `/readyz` 200 (after a 10 s wait), a 200 read and a 2xx write.
- `drill_limit_holds`: appends `NODE_NOTE_RATE_LIMIT_MAX=3` to the client `.env` and force-recreates the app. It stops the limits container, then makes four note creates. Creates 1–3 must return 201 and create 4 must return 429 with a `Retry-After` header.
- `finding` / `die` / `step`: output helpers. `finding` records and continues, and `die` aborts.
- `cleanup` (EXIT trap): removes the stack, its volumes, the drill image and the temp and client directories. It prints `DEPENDENCY DRILL PASSED` only if the exit code is 0 and `PASS=1`. Otherwise it lists the findings or the exit code.

## Relationships
This file has no neighbors in the dependency graph. It is run on its own via `npm run dependency:drill`. Its helper functions (`drill_remove_project`, `drill_container_of`, `drill_make_client`, `drill_overlay` and `drill_assert_labelled`) come from a sourced `drill-lib.sh` file. It also calls a `deploy.sh` script in the same directory to bring the stack up, passing `DEPLOY_COMPOSE_OVERLAY` and `DEPLOY_TIMEOUT` (default 300).

## Notes
- Environment variables:
  - `CONTAINER_ENGINE` (default `podman`)
  - `DEPENDENCY_DRILL_PORT` (default 3997)
  - `DEPENDENCY_DRILL_RECOVERY_SECONDS`
  - `DEPLOY_TIMEOUT`
  - `DEPENDENCY_DRILL_KEEP`: if set, skips cleanup and prints the project and tmp names instead.
- The script dies up front if the port is already in use.
- Project and image names include `$$` (the PID), so concurrent runs do not collide.
- The rate-limit budget is read at app boot, so `drill_limit_holds` restarts the app. The 429 on create 4 comes from the in-memory fallback while Redis is down.
- Pass/fail logic: the script exits 1 if any findings exist, and `PASS=1` is only set after that check.
