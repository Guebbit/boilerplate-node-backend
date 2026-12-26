---
source: docker/ensure-deps.sh
source_sha256: 16da9caef7dd677205e715c24a9a25faa43251277eb3caf6ffe45aca1730eee3
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:13:19.951368+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/ensure-deps.sh

## Purpose
A POSIX shell script that keeps `/app/node_modules` in sync with the npm lockfile under `/app` for the dev compose services. Compose mounts `/app/node_modules` as a volume that outlives the container, so it keeps the install from the day it was created. A dependency added later would be missing until this script runs `npm ci`.

## Key elements
- **`lock_file`**: the npm lockfile under `/app`, whose hash is checked.
- **`stamp_file`** (`/app/node_modules/.package-lock.sha256`): records the lockfile hash from the last install. It lives inside the `node_modules` volume.
- **`current` / `recorded`**: the SHA-256 of the lockfile now, and the hash read from the stamp. A missing stamp reads as empty.
- **Flow**:
  1. If `current` equals `recorded`, exit 0 and do nothing.
  2. Otherwise, print `ensure-deps: package-lock.json changed, running npm ci`.
  3. `cd /app`, run `npm ci`, then write `current` to the stamp.

## Relationships
- It has no dependency-graph neighbors.
- The `dev` stage of `docker/Dockerfile` writes the same stamp after its own install, so the first start finds a current stamp and skips the install.

## Notes
- Per its header comments, it is called by the `app`, `worker` and `cron` dev compose services.
- It runs with `set -eu`. If `npm ci` fails, the script exits non-zero and the stamp is not updated, so the next run retries.
- `npm ci` is the same install the dev image runs.
- The stamp is written only after a successful install.
- Any change to the stamp's path or format must be matched in the Dockerfile `dev` stage. The two must agree for the first-start skip to work.
