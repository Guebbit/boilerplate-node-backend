---
source: docker/ensure-deps.sh
generated_at: 2026-12-14T06:51:49.449556+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/ensure-deps.sh

## Purpose
A POSIX shell script that keeps `/app/node_modules` in sync with the lockfile at `/app/package.json`'s sibling lock data for the dev compose services. Compose mounts `/app/node_modules` as a volume that outlives the container, so it keeps its original install. A dependency added later would be missing until this script runs `npm ci`.

## Key elements
- **`lock_file`**: the lockfile under `/app` that gets hashed.
- **`stamp_file`**: `/app/node_modules/.package-lock.sha256`. It stores the lockfile hash from the last install and lives inside the `node_modules` volume.
- **`current` / `recorded`**: the `sha256sum` of the lockfile, and the contents of the stamp. A missing stamp reads as an empty string.
- **Logic**:
  - If the two hashes match, the script exits 0 and does nothing.
  - Otherwise it prints `ensure-deps: lockfile changed, running npm ci`, runs `cd /app && npm ci`, and writes the new hash to the stamp.

## Relationships
The graph lists no neighbors. The script's comments name these:
- **Callers**: the `app`, `worker` and `cron` services in the dev compose override file.
- **`docker/Dockerfile`**: its `dev` stage writes the same stamp after its own install, so the first container start finds a current stamp and skips `npm ci`.

## Notes
- `set -eu` is on. If `npm ci` fails, the script exits non-zero before the stamp is written, so the next run retries.
- `npm ci` is the same install the dev image runs.
- The stamp sits inside `node_modules`, so it is tied to the volume. A fresh volume has no stamp and triggers an install.
- The script only checks the lockfile hash. It does not look at `package.json` or at what is actually installed in `node_modules`.
