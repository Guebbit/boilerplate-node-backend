---
source: scripts/security/pending-updates.sh
generated_at: 2026-12-19T04:33:27.049207+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/security/pending-updates.sh

## Purpose
Keeps a single "Pending updates" GitHub issue current. It lists the open Dependabot pull requests of the backend and frontend repos. It also lists version-pinned binaries that have a newer upstream release. Dependabot can't see those pins (an `ARG`, an `env:` entry, a shell variable), and it doesn't read workflow `container:` images. It needs only `gh`.

Run it as `bash scripts/security/pending-updates.sh` to rewrite the issue, which needs `issues: write`. Run it with `--print` to print the body and write nothing.

## Key elements
- **`is_newer pinned latest`**: compares versions with `sort -V` after stripping a leading `v`. It returns true only when `latest` is strictly higher.
- **`check name pinned latest where [released]`**: appends a table row to the global `behind` when upstream is ahead. It exits 1 if the pin or the upstream version is empty.
- **`pin_in file regex`**: extracts the first capture group of a `sed -E` regex from a file in the checkout.
- **`latest_release repo`**: returns `tag date` of a repo's latest GitHub release.
- **`latest_tag repo prefix regex`**: returns the highest matching tag via `matching-refs`. It is used for projects with no releases, or to stay inside a release line.
- **`dependabot_prs repo`**: lists open PRs by `app/dependabot` (limit 100) as markdown bullets with the base branch.
- **Pinned binaries checked**:
  - restic, rclone and mongo-tools, in `docker/Dockerfile.backup`.
  - supercronic, in both `docker/Dockerfile` and `docker/Dockerfile.backup`.
  - kind and kubectl, in `.github/workflows/k8s-rig.yml`.
  - Envoy Gateway, in `k8s/rig.sh`.
  - ZAP and testssl, in `.github/workflows/outside-scan.yml`.
  - hadolint and kube-linter, in `.github/workflows/ci.yml`.
  - The frontend's `cypress/included` image, read from two workflow files in the frontend repo's `.github/workflows/` directory.
- **Issue body**: either "Nothing pending", or sections for the Dependabot PRs per repo and for the binaries-behind table. If `HEADROOM_FILE` is non-empty, a "Jobs near their timeout" section is appended.
- **Issue writing**: finds the open issue by the `pending-updates` label and edits it. If none exists, it creates the label with `--force` and then the issue titled "Pending updates".

## Relationships
No dependency-graph neighbors. It is self-contained: it reads pins from files in the checkout and calls the GitHub API through `gh`.

## Notes
- Environment: `GH_TOKEN`; `FRONTEND_REPO` (default `Guebbit/boilerplate-vue-frontend`); `FRONTEND_TOKEN` (defaults to `GH_TOKEN`); `HEADROOM_FILE` (optional). The backend repo comes from `GITHUB_REPOSITORY` or `gh repo view`.
- It is fail-fast. A missing pin or upstream version aborts the run, so a moved pin line or a changed regex breaks the job loudly.
- kubectl is tracked only for the newest patch of the pinned minor, because it may differ from the node by at most one minor. Its row has no release date.
- testssl is compared by minor only, because only a floating minor tag is published. The digest is moved by hand.
- Supercronic is checked in both Dockerfiles, so drift between them also appears.
- The issue is found by label, never by title, and is never closed. An empty week rewrites it to "Nothing pending".
- Dependabot PR titles are inserted as text only.
- It does `cd` to the repo root, so it can run from any directory.
