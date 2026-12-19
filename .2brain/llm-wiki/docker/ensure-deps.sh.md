---
source: docker/ensure-deps.sh
generated_at: 2026-12-19T04:19:43.373165+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/ensure-deps.sh

## Purpose
A POSIX shell script that keeps `/app/node_modules` in sync with the lockfile for the dev compose services. Compose mounts `/app/node_modules` as a volume that outlives the container, so it keeps its original install. A dependency added later would be missing until this script runs `npm ci`.

## Key elements
- **`lock_file`**: the lockfile under `/app` that gets hashed.
- **`stamp_file`**: `/app/node_modules/.package-lock.sha256`. It holds the lockfile hash recorded at the last install and lives inside the `node_modules` volume.
- **`current` / `recorded`**: `current` is the lockfile's `sha256sum`. `recorded` is the stamp's contents, or an empty string if the stamp is missing or unreadable.
- **Control flow**:
  - If the hashes match, the script exits 0 and does nothing.
  - Otherwise it prints `ensure-deps: package-lock.json changed, running npm ci`, runs `cd /app && npm ci`, then writes the new hash to the stamp.

## Relationships
The graph shows no dependencies. The script's comments name one related file:
- **`docker/Dockerfile`**: the `dev` stage writes the same stamp after its own install, so the first container start finds a current stamp and skips `npm ci`.

The comments also say the script is called by the `app`, `worker` and `cron` dev compose services.

## Notes
- `set -eu` is on. A failed `npm ci` aborts the script before the stamp is written, so the next run retries.
- A missing stamp counts as stale, so it triggers `npm ci`.
- The script and the Dockerfile must agree on the stamp path and hash format, or the first start will reinstall.
