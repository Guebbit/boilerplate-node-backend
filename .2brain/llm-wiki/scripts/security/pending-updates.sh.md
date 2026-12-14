---
source: scripts/security/pending-updates.sh
generated_at: 2026-12-14T07:25:41.140346+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/security/pending-updates.sh

## Purpose
Maintains a single GitHub issue titled "Pending updates" that lists the open Dependabot pull requests of the backend and frontend repositories, plus version-pinned binaries that have a newer upstream release. Dependabot cannot see pins in an `ARG`, a workflow `env:` entry or a shell variable, and it does not read workflow `container:` images, so this script covers those gaps. It needs only `gh`, with no npm install.

## Key elements
- **Usage**: `bash scripts/security/pending-updates.sh` rewrites the issue and needs `issues: write`. `--print` prints the body and writes nothing.
- **Environment**:
  - `GH_TOKEN` is the token `gh` authenticates with.
  - `FRONTEND_REPO` defaults to `Guebbit/boilerplate-vue-frontend`.
  - `FRONTEND_TOKEN` defaults to `GH_TOKEN`.
  - The backend repo comes from `GITHUB_REPOSITORY`, or from `gh repo view` if that is unset.
- `is_newer pinned latest`: returns true if `latest` is higher than `pinned`. It ignores a leading `v` and compares with `sort -V`.
- `check name pinned latest where [released]`: appends a Markdown table row to the `behind` variable when upstream is ahead. It exits with an error if the pin or the upstream version is empty.
- `pin_in file regex`: extracts the first capture group of a `sed` regex from a file in the checkout.
- `latest_release repo`: returns `tag date` of a repository's latest GitHub release.
- `latest_tag repo prefix regex`: returns the highest tag matching a regex, for projects with no releases or a release line to stay inside.
- **Pins checked**:
  - restic, rclone and mongo-tools in `docker/Dockerfile.backup`.
  - supercronic in both `docker/Dockerfile` and `docker/Dockerfile.backup`.
  - kind and kubectl in the `k8s-rig.yml` workflow.
  - Envoy Gateway in `k8s/rig.sh`.
  - ZAP and testssl in the `outside-scan.yml` workflow.
  - hadolint and kube-linter in the `ci.yml` workflow.
  - The frontend's `cypress/included` image in the frontend repo's `lighthouse.yml` and `visual.yml` workflows, fetched through the contents API.
- `dependabot_prs repo`: lists open PRs authored by `app/dependabot` as Markdown bullets, up to 100 per repo.
- **Issue publishing**: builds the body, then finds the open issue labelled `pending-updates` and edits it. If none exists, it creates the label with `--force` and creates the issue.

## Relationships
No graph neighbors; the script does not interact with other files in the dependency graph. It reads pin values from the files listed above and talks to GitHub through `gh`.

## Notes
- The script runs under `set -euo pipefail` and `cd`s to the repo root first.
- A missing pin or upstream version aborts the run with an error. A pin regex that stops matching therefore fails the run rather than silently dropping a row.
- kubectl is compared only against the newest patch of its pinned minor, because the cluster node may differ by at most one minor.
- testssl publishes only a floating minor tag, so a row means a new minor version. The image digest is updated by hand.
- ZAP and testssl pins are read from `ZAP_IMAGE`/`TESTSSL_IMAGE` values, and the regex ignores the `@digest` part.
- Dependabot PR titles are inserted as text, never executed.
- The issue is found by label, not title, and is never closed. An empty week rewrites it to "Nothing pending".
- Frontend calls use `FRONTEND_TOKEN`, which is needed when `GH_TOKEN` cannot read that repo.
- The cypress check reports an error if a workflow has no `cypress/included` pin, and checks every pin found in each file.
- The rclone comment mentions the append-only server image tag in `compose.backup-server.yaml`, but only the `Dockerfile.backup` pin is actually checked.
