---
source: docker/dependency-drill.sh
generated_at: 2026-12-14T09:37:09.365919+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/dependency-drill.sh

## Purpose
An end-to-end drill that shows what the app does while one of its backing services is down. It runs against the real production compose setup, with a throwaway client and a mailpit container as the mail sink. For `database`, `cache`, `queue` and `limits` (the rate-limit Redis), one at a time, it stops the service, checks that reads and writes answer within a time budget, checks that a signup made during the outage is held rather than lost, then restarts the service and checks recovery. Surprises are recorded as FINDINGS, never auto-fixed, and they make the script exit 1. Run it with `npm run dependency:drill`. Docs are in `docs/operate/dependency-drill.md`.

## Key elements
- **Configuration**: `CONTAINER_ENGINE` (default `podman`), `DEPENDENCY_DRILL_PORT` (3997), `DEPENDENCY_DRILL_MAIL_PORT` (3998), `DEPENDENCY_DRILL_RECOVERY_SECONDS` (180) and `DEPENDENCY_DRILL_KEEP` (skip cleanup). `ANSWER_BUDGET_MS` is 6000 (the 5 s server-selection limit plus 1 s). The project name and image tag include the PID (`$$`). The mailpit image is read from the `image:` line of the development compose override.
- `step`, `die`, `finding`: `step` prints a heading. `die` aborts because the drill itself is broken. `finding` records an app misbehaviour in `FINDINGS` and continues.
- `cleanup` (EXIT trap): runs `compose down -v`, removes the project via `drill_remove_project`, removes the image and deletes the temp dir. It then prints `DEPENDENCY DRILL PASSED`, the list of findings, or a generic failure message.
- `compose`: wraps `$ENGINE compose` with the client's `.env`, the production compose files and a generated overlay file in the temp dir (labels and the mailpit sink).
- `container_of`: looks up a service's container id through `drill_container_of`.
- `call`: curl helper that sets `status` and `millis`, writes the body and headers to the temp dir, and sends `$TOKEN` as a bearer credential when it is set. A call with no answer in 30 s becomes status `000`.
- `read_messages`: GETs `/locales/qaa-x-drill<N>/messages`. The language is one nobody has asked for, so the response cache cannot hide a database outage. It is expected to return 404 (`LOCALE_LANGUAGE_NOT_FOUND`).
- `signup`: POSTs `/account/signup` with a generated unique email and password and sets `email`.
- `mails_for`, `wait_mail`: query the mailpit search API and poll until a mail arrives.
- `wait_readyz`: polls `/readyz` until it returns the wanted status.
- `expect_answer`: checks the status (exact, or `2xx`) and the time budget, and records findings.
- `fallback_total`: sums `rate_limit_store_fallback_total` for the `signup-*` namespaces from `/observability/metrics`, authenticated with the client's `metrics_token` secret.
- `drill <service> <ready_down>`: runs the sequence for one dependency.
  - **Baseline**: `/readyz` is 200, a read returns 404 and a signup returns 201.
  - **Stopped**: `/readyz` is 503 for the database and 200 for the others. A read and a write are checked, 503 for the database and 404 and 2xx for the others. For `limits`, the fallback counter must rise.
  - **Restarted**: `/readyz` returns 200 again, a fresh signup returns 201, and its mail and any mail held during the outage must reach the sink.

## Relationships
- Sources the shared drill helper script `drill-lib.sh` (in the same directory) for `drill_remove_project` and `drill_container_of`.
- Uses the generated client under `clients/$PROJECT/` (`.env` and `secrets/metrics_token`).
- Calls the app's `/readyz`, `/locales/.../messages`, `/account/signup` and `/observability/metrics` endpoints.

## Notes
- The final rate-limit scenario is described in the header comment. With the `limits` Redis down and the note-create budget set to 3, four note creates by one signed-in editor must answer 201, 201, 201 and 429 with a `Retry-After`. The drill grants its throwaway account the `editor` role by hand and sets the authenticator mark to pass the staff-role gate. The code that does this is beyond the part of the file shown here.
- Only the database outage is expected to make `/readyz` return 503. The script notes that it reads only the Mongo connection. The other three services must leave it at 200.
- Every container carries `crew=boilerplate` so leftovers can be traced to their owner.
- The client directory under `clients/` is gitignored, holds generated secrets, and is removed at exit.
- With `DEPENDENCY_DRILL_KEEP` set, cleanup is skipped and the project name and temp path are printed.
- The script runs under `set -euo pipefail` and changes to the repository root first.
