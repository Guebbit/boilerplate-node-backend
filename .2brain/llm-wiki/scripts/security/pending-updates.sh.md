---
source: scripts/security/pending-updates.sh
source_sha256: f603663aaf43062b467d6f62b364277dafb34c256acc60225424e279fdaf3433
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T10:15:22.672954+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/security/pending-updates.sh

## Purpose
Maintains a single "Pending updates" GitHub issue on the backend repository. The issue lists the open Dependabot pull requests of both the backend and the paired frontend repository. It also lists version-pinned binaries whose upstream release is newer than the pin. Dependabot cannot see those pins (an `ARG`, an `env:` value, a shell variable) and never reads workflow `container:` images, so this script covers that gap. It needs only `gh`, with no npm install.

## Key elements
- **`--print` flag**: prints the issue body to stdout and writes nothing. Without it, the issue is created or rewritten.
- **`is_newer pinned latest`**: version comparison using `sort -V`, ignoring a leading `v`.
- **`check name pinned latest where [released]`**: appends a Markdown table row to the global `behind` when upstream is ahead. It exits 1 if the pin or the upstream version is empty.
- **`pin_in file regex`**: extracts the first capture group of a `sed -E` regex from a local file.
- **`latest_release repo`**: returns `tag date` from the GitHub "latest release" API.
- **`latest_tag repo prefix regex`**: returns the highest tag matching a regex via `git/matching-refs`. It is used for projects with no GitHub releases, or where the release line must be constrained.
- **`dependabot_prs repo`**: lists open PRs authored by `app/dependabot` (limit 100) as Markdown bullets with the base branch.
- **Pin checks**, run in order:
  - `restic`, `rclone`, `mongo-tools` (in `docker/Dockerfile.backup`).
  - `supercronic` (in both `docker/Dockerfile` and `docker/Dockerfile.backup`).
  - `kind` and `kubectl` (in the `k8s-rig.yml` workflow).
  - Envoy Gateway (`EG_VERSION` in `k8s/rig.sh`).
  - ZAP and testssl (in the `outside-scan.yml` workflow).
  - `hadolint` and `kube-linter` (in the `ci.yml` workflow).
  - `cypress/included` in the frontend repository's `lighthouse` and `visual` workflow files, fetched through the contents API.
- **Issue writing**: finds the open issue by the `pending-updates` label and edits it. If none exists, it creates the label (`--force`) and the issue. It writes the body through a temp file removed by a `trap`.

## Relationships
No graph neighbors. It reads pins from files in the same checkout (listed above) and calls the GitHub API through `gh`.

## Notes
- Runs `cd` to the repository root first, so it works from any directory.
- Environment: `GH_TOKEN`; `FRONTEND_REPO` (default `Guebbit/boilerplate-vue-frontend`); `FRONTEND_TOKEN` (defaults to `GH_TOKEN`, used for all frontend reads); `GITHUB_REPOSITORY` (otherwise taken from `gh repo view`).
- It fails fast (exit 1) if any expected pin cannot be found, so renaming or reformatting a pinned line breaks the job instead of silently skipping it.
- `kubectl` is compared only against the newest patch of the pinned minor version, and has no release date (`-`).
- `testssl` is compared by minor version only, because only a floating minor tag is published. The digest must be updated by hand.
- `supercronic` is checked in each Dockerfile, so drift between them shows up as separate rows.
- Every `cypress/included` pin found in each frontend workflow is checked.
- The issue is never closed. An empty week rewrites the body to "Nothing pending (checked <date>)".
- PR titles are inserted as text only, never executed.
- The rclone comment mentions the append-only server's image tag in `compose.backup-server.yaml`, but the script only checks the `Dockerfile.backup` `ARG`.
