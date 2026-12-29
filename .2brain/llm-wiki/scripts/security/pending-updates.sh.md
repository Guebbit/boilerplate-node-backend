---
source: scripts/security/pending-updates.sh
source_sha256: 5279907277dd3f06f4dafc9a077dd1a31d572572145c9354d1862460d82c7d44
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T05:55:58.040312+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/security/pending-updates.sh

## Purpose
Keeps a single "Pending updates" GitHub issue current. It collects three things: critical vulnerabilities in third-party images, open Dependabot pull requests from the backend and frontend repos, and version-pinned binaries that have a newer upstream release. Dependabot can't see pins in an `ARG`, an `env:` entry or a shell variable. It also never reads a workflow's `container:` images. This script covers those gaps.

## Key elements
- **Modes**: with no argument it rewrites the issue, which needs `issues: write`. With `--print` it prints the body and writes nothing. It needs only `gh`, with no npm install.
- **Environment**: `GH_TOKEN`, `FRONTEND_REPO` (default `Guebbit/boilerplate-vue-frontend`), `FRONTEND_TOKEN` (falls back to `GH_TOKEN`), and `HEADROOM_FILE` (an optional markdown file appended under "Jobs near their timeout"). `GITHUB_REPOSITORY` sets the backend repo, and the script falls back to `gh repo view` when it is unset.
- `is_newer`: compares versions with `sort -V` and ignores a leading `v`.
- `check`: takes name, pinned version, latest version, location and release date. It appends a table row to `behind` when upstream is ahead. If the pin or the upstream version is empty, it exits with an error.
- `pin_in`: pulls a regex capture group out of a local file with `sed`.
- `latest_release`: returns `tag date` from the GitHub "latest release" API.
- `latest_tag`: returns the highest tag matching a regex, using `matching-refs`. It serves projects with no GitHub releases, or a release line to stay inside.
- **Pinned-binary checks**:
  - restic, rclone, mongo-tools: `docker/Dockerfile.backup`.
  - supercronic: both `docker/Dockerfile` and `docker/Dockerfile.backup`.
  - kind, kubectl: `.github/workflows/k8s-rig.yml`.
  - Envoy Gateway: `k8s/rig.sh`.
  - ZAP, testssl: `.github/workflows/outside-scan.yml`.
  - hadolint, kube-linter: `.github/workflows/ci.yml`.
- **Frontend Cypress check**: reads `lighthouse.yml` and `visual.yml` from the frontend repo through the GitHub contents API. It checks every `cypress/included:` image pin against the latest cypress release.
- **Image-scan section**:
  - Finds the newest of the last 5 completed scheduled `image-scan.yml` runs that has a non-expired `image-scan-third-party-*` artifact.
  - Downloads those artifacts, then lists open Dependabot PRs and extracts which image each one moves, using the "Updates/Bumps … from … to …" sentence in the PR body.
  - Reads each folder's `grype-report.md` for `| Critical |` rows.
  - Images whose report has no `### ` heading are listed as having no report, never counted as clean.
  - PRs with no recognizable sentence are tracked in `unread_pulls`.

## Relationships
No graph neighbors. It reads these files in the checkout: `docker/Dockerfile`, `docker/Dockerfile.backup`, `.github/workflows/k8s-rig.yml`, `outside-scan.yml` and `ci.yml`, and `k8s/rig.sh`. It consumes the `grype-report.md` artifacts that `image-scan.yml` produces (via `scripts/ci/image-scan-report.mts`). It reads the frontend repo's workflows over the GitHub API. The header points to `docs/build/dependency-vetting.md#pending-updates` for documentation.

## Notes
- The script `cd`s to the repo root, so it can run from anywhere.
- It uses `set -euo pipefail`. A missing pin or missing upstream version aborts the run rather than silently skipping the binary.
- kubectl is compared only within the pinned minor version, because kubectl may differ from the node by at most one minor. testssl is compared by minor version only, because it publishes only a floating minor tag.
- If the artifact download fails, the script continues (`|| true`) so the other sections are still written.
- The PR marker line is accepted only if its URL matches `https://github.com/<backend_repo>/pull/<number>`. This stops quoted release notes in a PR body from being mistaken for a marker.
- The workflow that runs it holds `issues: write`, so the script avoids npm installs.
