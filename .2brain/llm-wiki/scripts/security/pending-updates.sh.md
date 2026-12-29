---
source: scripts/security/pending-updates.sh
source_sha256: 5279907277dd3f06f4dafc9a077dd1a31d572572145c9354d1862460d82c7d44
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T05:09:14.577847+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/security/pending-updates.sh

## Purpose
Keeps a single "Pending updates" GitHub issue current. It collects three kinds of pending work: critical vulnerabilities in third-party images, open Dependabot pull requests from the backend and frontend repos, and version-pinned binaries that have a newer upstream release. Dependabot can't see pins in an `ARG`, an `env:` entry or a shell variable, and it doesn't read workflow `container:` images, so this script covers those gaps. It needs only `gh`, with no npm install, because the workflow that runs it holds `issues: write`.

## Key elements
- **Usage:** `bash scripts/security/pending-updates.sh` rewrites the issue. `--print` prints the body and writes nothing.
- **Environment:**
  - `GH_TOKEN` is what `gh` authenticates with.
  - `FRONTEND_REPO` defaults to `Guebbit/boilerplate-vue-frontend`.
  - `FRONTEND_TOKEN` defaults to `GH_TOKEN`.
  - `HEADROOM_FILE` is an optional markdown file appended under "Jobs near their timeout".
  - `GITHUB_REPOSITORY` is used for the backend repo, falling back to `gh repo view`.
- **`is_newer`:** compares two versions with `sort -V` and ignores a leading `v`.
- **`check`:** adds a table row to the `behind` variable when upstream is newer than the pin. It exits with an error if the pin or the upstream version is empty.
- **`pin_in file regex`:** extracts the first regex capture from a checkout file with `sed`.
- **`latest_release repo`:** returns the latest GitHub release as `tag date`.
- **`latest_tag repo prefix regex`:** returns the highest matching tag via `matching-refs`. It is used for projects with no GitHub releases, or to stay inside a release line.
- **Pinned binaries checked:**
  - `restic`, `rclone` and `mongo-tools` in `docker/Dockerfile.backup`.
  - `supercronic` in both `docker/Dockerfile` and `docker/Dockerfile.backup`.
  - `kind` and `kubectl` in `.github/workflows/k8s-rig.yml`.
  - Envoy Gateway in `k8s/rig.sh`.
  - ZAP and testssl images in `.github/workflows/outside-scan.yml`.
  - `hadolint` and `kube-linter` in `.github/workflows/ci.yml`.
- **Frontend Cypress check:** reads `lighthouse.yml` and `visual.yml` from the frontend repo through the contents API. It compares every `cypress/included:` pin with the latest `cypress-io/cypress` release.
- **Image-scan section:**
  - It finds the newest of the last 5 completed scheduled `image-scan.yml` runs that has non-expired `image-scan-third-party-*` artifacts.
  - It downloads those artifacts and reads each `grype-report.md`, collecting the `| Critical |` rows.
  - It lists open Dependabot PRs (up to 100) and parses their bodies for "Updates/Bumps X from A to B" sentences.
  - It records PRs whose body has no such sentence as unread.
  - Images with no report heading are listed as having no report. They are never counted as free of holes.
  - It strips the registry prefix from image names to match Dependabot's naming.

## Relationships
No graph neighbors. It reads these files in the checkout: `docker/Dockerfile`, `docker/Dockerfile.backup`, `.github/workflows/k8s-rig.yml`, `.github/workflows/outside-scan.yml`, `.github/workflows/ci.yml` and `k8s/rig.sh`. It consumes `grype-report.md` artifacts from the `image-scan.yml` workflow, which `scripts/ci/image-scan-report.mts` produces. Its documentation is `docs/build/dependency-vetting.md#pending-updates`.

## Notes
- It does `cd` to the repo root, and it runs with `set -euo pipefail`.
- A missing pin or upstream version aborts the whole run on purpose, so a changed file layout is noticed.
- `kubectl` is tracked only within the pinned minor, because it may differ from the node by one minor at most.
- `testssl` publishes only a floating minor tag, so a row there means a new minor release. The digest is moved by hand.
- A failed artifact download is tolerated (`|| true`) so the other sections are still written.
- PR markers are accepted only if the URL matches this repo's own pull URL. This keeps a quoted release note in a PR body from being mistaken for one.
- The temporary work directory is removed by an `EXIT` trap.
