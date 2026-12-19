---
source: docker/ensure-deps.sh
generated_at: 2026-12-19T05:57:52.630645+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/ensure-deps.sh

## Purpose
A POSIX shell script that keeps `/app/node_modules` in sync with the lockfile for the dev compose services. Compose mounts `/app/node_modules` as a volume that outlives the container, so it keeps its original install. A dependency added later would be missing until this script runs `npm ci`.

## Key elements
- **Lockfile hash check:** computes the sha256 of the lockfile at `/app` with `sha256sum`.
- **Stamp file:** `/app/node_modules/.package-lock.sha256` holds the hash recorded after the last successful install. A missing stamp is treated as empty and so counts as a mismatch.
- **Match:** exits 0 and does nothing.
- **Mismatch or no stamp:** prints `ensure-deps: package-lock.json changed, running npm ci`, runs `cd /app && npm ci`, then writes the new hash to the stamp file.
- **`set -eu`:** the script aborts on any error or unset variable. If `npm ci` fails, the stamp is not written, so the next run retries.

## Relationships
No dependency-graph neighbors. According to its own comments:
- It is called by the `app`, `worker` and `cron` services of the dev compose setup.
- The `dev` stage of `docker/Dockerfile` writes the same stamp after its own install. The first container start therefore finds a current stamp and skips the install.

## Notes
- The stamp lives inside the `node_modules` volume. Recreating the volume removes the stamp, which triggers a fresh `npm ci`.
- The script uses `npm ci`, the same install the dev image runs. The comments note this. `npm ci` installs exactly what the lockfile specifies.
- The script only compares the lockfile hash. Changes to `package.json` that are not reflected in the lockfile do not trigger an install.
