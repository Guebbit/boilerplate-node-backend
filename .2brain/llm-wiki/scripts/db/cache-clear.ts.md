---
source: scripts/db/cache-clear.ts
source_sha256: d97debbbf95e1c2a961b3741e11c316bf2d72daebadd76f5a9870fb1d475f2b5
context_sha256: 0e4b492bc0b8a45aa2f56ee05d31cde2c2a9ce2dbc0f0ea12120272def42c728
generated_at: 2026-12-14T10:04:35.781948+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/db/cache-clear.ts

## Purpose
A hand-run CLI script that deletes every cached API response belonging to this app from Redis. The API invalidates its own cache on writes it handles, but writes that bypass it (`scenario:apply`, one-off scripts under `ops/`, `mongosh` sessions) leave stale answers being served until they expire. This script clears them. `scenario:apply` also calls it automatically.

## Key elements
- **Script body (passed to `runScript`)**: calls `clearCache()`, which returns `{ deleted, reachable }`. If `reachable` is false it throws an error saying the cache was NOT cleared. Otherwise it logs `Cache cleared: <deleted> keys removed.`
- **Cleanup callback**: `() => stopCache()` is passed as the third argument to `runScript`, so the Redis connection is closed when the script finishes.
- **Usage**:
  - `npm run tool -- db:cache:clear` runs against the compose Redis hostname.
  - `npm run host -- tool -- db:cache:clear` runs against localhost.

## Relationships
- `scripts/run-script.ts`: provides `runScript`, which wraps the script. It is called with `undefined` as its first argument, so the script never opens Mongo and records no outcome. `runScript` never rejects, which is why the call is prefixed with `void`.
- `src/infrastructure/adapters/cache.ts`: provides `clearCache` (does the deletion) and `stopCache` (shutdown).
- `src/infrastructure/adapters/logger.ts`: provides `logger`, used for the success message.
- `src/infrastructure/config/dotenv.ts`: imported first, for its side effect of loading environment configuration before the cache adapter is used.

## Notes
- Deletion is scoped to `NODE_REDIS_CACHE_PREFIX`, never `FLUSHALL`, so it is safe on a shared Redis.
- `clearCache` fails open (for the seeder). This script deliberately turns an unreachable Redis into an error. Otherwise it would print "0 keys removed" and exit 0 with nothing cleared, which looks the same as a genuinely empty cache.
- The API's own invalidation (`invalidateCache` in the HTTP cache middleware) only covers writes that go through the API, which is why this script exists.
- The `void runScript(...)` call carries an ESLint disable for no-floating-promises, justified by `runScript` never rejecting.
