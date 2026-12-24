---
source: scripts/security/pending-updates.sh
source_sha256: e8a6d58238fe75f9efda61c8833a047b121ba177057d649369838a612d0d6558
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T04:19:37.170102+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/security/pending-updates.sh

## Purpose
Keeps a single "Pending updates" GitHub issue current. The issue lists the open Dependabot pull requests of the backend and frontend repos. It also lists version-pinned binaries that have a newer upstream release. Dependabot can't see those pins: they sit in Dockerfile `ARG`s, workflow `env:` entries and shell variables. It also never reads workflow `container:` images. The script needs only `gh` and runs without an npm install, because the workflow that runs it holds `issues: write`.

## Key elements
- **Usage**: `bash scripts/security/pending-updates.sh` rewrites the issue. `--print` prints the body and writes nothing.
- **Environment**:
  - `GH_TOKEN` authenticates `gh`.
  - `FRONTEND_REPO` defaults to `Guebbit/boilerplate-vue-frontend`.
  - `FRONTEND_TOKEN` defaults to `GH_TOKEN`.
  - `HEADROOM_FILE` is an optional markdown file appended under "Jobs near their timeout".
  - The backend repo comes from `GITHUB_REPOSITORY`, or from `gh repo view`.
- `is_newer pinned latest`: compares versions with `sort -V`, ignoring a leading `v`.
- `check name pinned latest where [released]`: appends a table row to `$behind` when upstream is ahead. It exits 1 if the pin or the upstream version is empty.
- `pin_in file regex`: extracts the first captured value from a file in the checkout, using `sed`.
- `latest_release repo`: returns `tag date` from the GitHub latest-release API.
- `latest_tag repo prefix regex`: returns the highest matching tag via `matching-refs`. It is used where there are no releases or where the pin must stay within a release line.
- `dependabot_prs repo`: returns one Markdown bullet per open PR by `app/dependabot`, up to 100.
- **Binaries checked**:
  - restic, rclone, mongo-tools and supercronic: `docker/Dockerfile.backup`. supercronic is also checked in `docker/Dockerfile`.
  - kind and kubectl: `.github/workflows/k8s-rig.yml`.
  - Envoy Gateway: `k8s/rig.sh`.
  - ZAP and testssl: `.github/workflows/outside-scan.yml`.
  - hadolint and kube-linter: `.github/workflows/ci.yml`.
  - `cypress/included`: the frontend's `lighthouse.yml` and `visual.yml`, fetched through the contents API.
- **Issue handling**: finds the open issue labelled `pending-updates`. It edits that issue, or creates the label (with `--force`) and a new issue titled "Pending updates".

## Relationships
No graph neighbours. The script is self-contained: it reads the pin files named above from the checkout and talks to the GitHub API through `gh`.

## Notes
- It `cd`s to the repo root, so it can be run from any directory.
- kubectl is tracked as the newest patch of the pinned minor, because kubectl may differ from the node by at most one minor version. The kubectl row has no release date.
- testssl is compared by minor version only, since it publishes a floating minor tag. The image digest is moved by hand.
- A missing pin or upstream version aborts the script with exit 1, so a changed file layout shows up as a failure. This covers each frontend workflow lacking a `cypress/included` pin.
- The issue is found by label, never by title, and is never closed. An empty week rewrites it to "Nothing pending".
- Dependabot PR titles are inserted as text and never run as commands.
- The "Jobs near their timeout" section is added only when `HEADROOM_FILE` is non-empty.
