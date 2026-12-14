---
source: scripts/db/cache-clear.ts
source_sha256: d97debbbf95e1c2a961b3741e11c316bf2d72daebadd76f5a9870fb1d475f2b5
context_sha256: 0e4b492bc0b8a45aa2f56ee05d31cde2c2a9ce2dbc0f0ea12120272def42c728
generated_at: 2026-12-14T07:15:07.807321+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/db/cache-clear.ts

## Purpose
A manual CLI script that deletes every cached API response belonging to this app from Redis. The API invalidates its own cache on writes, but writes that bypass it (`scenario:apply`, one-off scripts under `ops/`, a `mongosh` session) leave stale answers being served until TTL expiry. `scenario:apply` calls this automatically. Run it by hand after any manual database surgery.

## Key elements
- **Top-level `runScript(...)` call** — the file's only logic. It is invoked with `void` and has an eslint-disable for the floating promise, since `runScript` never rejects.
  - First argument is `undefined`, so the script never opens Mongo and records no outcome.
  - The main callback calls `clearCache()`, then throws if `reachable` is false. Otherwise it logs `Cache cleared: <deleted> keys removed.`
  - The cleanup callback calls `stopCache()`.

## Relationships
- **`scripts/run-script.ts`** — supplies `runScript`, which wraps the task and the cleanup. Failures are reported through the exit code rather than a rejected promise.
- **`src/infrastructure/adapters/cache.ts`** — supplies `clearCache()`, which returns `{ deleted, reachable }`, and `stopCache()`, which closes the cache connection.
- **`src/infrastructure/adapters/logger.ts`** — supplies `logger`, used for the success message.
- **`src/infrastructure/config/dotenv.ts`** — imported for its side effect, so environment config (including `NODE_REDIS_CACHE_PREFIX`) is loaded before the other imports.

## Notes
- **Unreachable Redis is a failure here.** `clearCache` fails open for the seeder, which would otherwise print "0 keys removed" and exit 0 with the cache untouched. This script throws instead, because clearing the cache is its whole job.
- **Prefix-scoped.** Only keys under `NODE_REDIS_CACHE_PREFIX` are cleared, never `FLUSHALL`, so a shared Redis is safe.
- **Usage:** `npm run tool -- db:cache:clear` runs against the compose Redis hostname. `npm run host -- tool -- db:cache:clear` runs against localhost.
- The API-side invalidation lives in `invalidateCache` in `src/infrastructure/http/middlewares/cache.ts`.
