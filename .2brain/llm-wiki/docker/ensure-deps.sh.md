---
source: docker/ensure-deps.sh
generated_at: 2026-12-14T09:38:36.391901+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/ensure-deps.sh

## Purpose
A POSIX shell script that keeps `/app/node_modules` in sync with the lockfile at `/app/` for the dev compose services. Compose mounts `/app/node_modules` as a persistent volume, so it retains the install from when it was first created and misses dependencies added later. This script detects a changed lockfile and reinstalls.

## Key elements
- **Lockfile hash**: computes the sha256 of the lockfile (`/app/package-lock.json`, held in the `lock_file` variable) using `sha256sum`.
- **Stamp file**: `/app/node_modules/.package-lock.sha256` holds the hash recorded after the last install. A missing stamp is treated as empty and so counts as a mismatch.
- **Match**: if the current hash equals the recorded one, the script exits 0 and does nothing.
- **Mismatch**: the script prints `ensure-deps: package-lock.json changed, running npm ci`, runs `cd /app && npm ci`, then writes the new hash to the stamp file.

## Relationships
- No graph neighbors. The script's header comment says it is called by the `app`, `worker` and `cron` compose services, but this is not a tracked dependency.
- The header comment also says the `dev` stage of `docker/Dockerfile` writes the same stamp after its own install, so the first container start finds a current stamp and skips `npm ci`.

## Notes
- The script runs under `set -eu`. If `npm ci` fails, the script exits before writing the stamp, so the next start retries.
- Because the stamp lives inside `node_modules`, it is tied to the volume's lifecycle. Removing the volume also removes the stamp.
- The script uses `npm ci`, the same install command as the dev image, not `npm install`.
