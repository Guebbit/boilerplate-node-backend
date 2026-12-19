---
source: docker/dependency-drill.sh
source_sha256: 08385da83cda6b2f61198d63ee1a9876640479264dfaf893b7de7c34f5daf0e1
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-19T04:19:35.466253+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/dependency-drill.sh

## Purpose
An end-to-end drill that shows what the app does while one of its backing services is down. It runs against the real production compose stack with a throwaway client. For each of `database`, `cache`, `queue` and `limits` (the rate-limit Redis), it checks baseline, stops the service, checks behavior, then restarts it and checks recovery. It then checks that the note-create rate limit still refuses writes from in-process memory while the limits store is down. Unexpected behavior is recorded as a FINDING for the owner to card, never auto-fixed, and the script exits 1 if there are any. Run it with `npm run dependency:drill`. Docs are in `docs/operate/dependency-drill.md`.

## Key elements
- **Config/state**: `ENGINE` (`CONTAINER_ENGINE`, default `podman`), `PROJECT` (`boilerplate-dependency-drill-$$`), `PORT` (`DEPENDENCY_DRILL_PORT`, default 3997), `IMAGE`, a random hex `ADMIN_KEY`, `ANSWER_BUDGET_MS=6000`, `RECOVERY_SECONDS` (`DEPENDENCY_DRILL_RECOVERY_SECONDS`, default 180), plus `PASS`, `FINDINGS[]` and `WRITES` counters.
- `step`, `die`, `finding`: print a heading. `die` fails because the drill itself is broken. `finding` records an app surprise and carries on.
- `cleanup` (EXIT trap): removes the stack, its volumes, the project's containers, the image and the temp dir, then prints PASSED, the list of findings, or "DID NOT PASS". Setting `DEPENDENCY_DRILL_KEEP` skips the teardown.
- `compose`: runs `$ENGINE compose` with `compose.yaml`, `compose.production.yaml` and the generated overlay, using the client's `.env`.
- `container_of`: looks up a service's container id.
- `call`, `read_notes`, `write_note`: curl the API with the bearer admin key, with a 30 s timeout (status `000` on no answer). They set `status` and `millis` and write the body and headers under `$TMP`.
- `wait_readyz`: polls `/readyz` until it returns the wanted status, within a deadline.
- `expect_answer`: checks the status (a `2xx` class is allowed) and that the answer came within the 6 s budget. Otherwise it records a finding.
- `drill <service> <readyz-while-down>`: runs the baseline, stopped and restarted phases. Baseline failures `die`. Down-phase failures are findings.
- `drill_limit_holds`: appends `NODE_NOTE_RATE_LIMIT_MAX=3` to the client `.env` and force-recreates `app`. It stops the limits store, then expects note creates to answer 201, 201, 201 and 429, with a `Retry-After` header on the 429.
- Main flow: it refuses if the port is busy, creates the client, builds the app image, boots via `docker/deploy.sh`, then runs `drill database 503`, `drill cache 200`, `drill queue 200`, `drill limits 200` and `drill_limit_holds`.

## Relationships
This file has no neighbors in the dependency graph. It is a standalone entry point that is run directly, for example through `npm run dependency:drill`. Its shell-level helpers and the stack it brings up are described in Key elements.

## Notes
- Expected results: while the database is down, `/readyz`, `GET /notes` and `POST /notes` all answer 503. For cache, queue and limits, `/readyz` stays 200, reads answer 200 and writes answer 2xx.
- For non-database services the script sleeps 10 s before checking `/readyz`, so a dropped connection has time to be noticed.
- SMTP is set to `smtp.invalid` so no mail leaves the drill.
- `PASS=1` is set only when the script ends with no findings. Findings make it exit 1 even if every step ran.
- The drill relies on `openssl`, `curl`, `awk` and a compose-capable container engine.
- It sources `docker/drill-lib.sh` for the client, overlay, container-lookup, project-removal and label-check helpers, and calls `docker/deploy.sh` to boot the stack. It also uses `compose.yaml` and `compose.production.yaml`. The client lives under the gitignored `clients/$PROJECT/` directory.
