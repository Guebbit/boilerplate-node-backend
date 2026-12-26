---
source: docker/ensure-deps.sh
source_sha256: 16da9caef7dd677205e715c24a9a25faa43251277eb3caf6ffe45aca1730eee3
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:24:21.775149+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/ensure-deps.sh

## Purpose
A POSIX shell script that keeps `/app/node_modules` in sync with the npm lockfile at `/app` for the dev compose services. Compose mounts `/app/node_modules` as a volume that outlives the container, so it keeps the install from when it was created. A dependency added later is missing until this script runs.

## Key elements
- **`lock_file`**: the container-side npm lockfile under `/app` that gets hashed.
- **`stamp_file`** (`/app/node_modules/.package-lock.sha256`): records the lockfile hash from the last install. It lives inside the `node_modules` volume.
- **`current` / `recorded`**: the lockfile's SHA-256, computed with `sha256sum`, and the contents of the stamp. A missing stamp reads as empty.
- **Control flow**:
  - If the hashes match, the script exits 0 and does nothing.
  - If there is no stamp or the stamp is old, it prints a message that the lockfile changed and `npm ci` is running. It then runs `cd /app && npm ci` and writes the new hash to the stamp.

## Relationships
No graph neighbors are listed. The script's own comments say:
- It is called by the `app`, `worker` and `cron` dev compose services.
- The `dev` stage of `docker/Dockerfile` writes the same stamp after its own install, so the first container start finds a current stamp and skips `npm ci`.

## Notes
- It runs under `set -eu`, so any failure, including a failed `npm ci`, aborts the script. The stamp is written only after `npm ci` succeeds, so a failed install is retried on the next start.
- It uses `npm ci`, the same install the dev image runs. Because `npm ci` does a clean install, it removes any existing `node_modules` contents. This includes the stamp, which is why the script rewrites it afterwards.
- The paths are hard-coded to `/app`, so the script is meant to run inside the container.
