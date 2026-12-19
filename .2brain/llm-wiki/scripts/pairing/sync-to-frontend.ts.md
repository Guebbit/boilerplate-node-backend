---
source: scripts/pairing/sync-to-frontend.ts
source_sha256: 0357f5fd89ac69f9f3322ee3c9c944892d4ae4e3570cbf9e9fd02edfd83f65fe
context_sha256: 5ec4af22e762fe0841fa53b91c8a4fe2c914af59a246eb6edd78db058e3e2d5f
generated_at: 2026-12-19T04:32:33.444407+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/pairing/sync-to-frontend.ts

## Purpose
CLI script (`npm run sync:frontend`) that copies every backend-owned shared file listed in `SHARED_FILES` into the paired frontend checkout, then runs the frontend's `npm run regenerate`. The frontend's copies are outputs, so the backend may overwrite them. Files the two repos merely keep identical by convenience are not on the list and are never touched.

## Key elements
- **Flags**: `--dry` reports what would be copied and writes nothing on either side. `--forced` copies every file even if hashes already match.
- **`fail(message)`**: prints to stderr and exits with code 1.
- **Frontend root check**: uses `resolveFrontendPath()` and fails if the directory doesn't exist.
- **Worktree guard**: unless `--dry`, refuses to write when this is a linked worktree and the target is the frontend's main checkout.
- **`STALENESS_GATES`**: runs `scripts/contracts/build-bundles.ts --check` via `npx tsx` before anything is copied. A failure aborts with the gate's stderr and nothing is written.
- **`Outcome` / `outcomes`**: maps each `SHARED_FILES` entry to one state: `copied`, `already-identical` (hash match), `would-copy` (`--dry`), or `missing-here`. Creates destination directories as needed.
- **Report helpers (`of`, `list`)**: filter outcomes by state and format them as `from -> to` pairs.
- **Missing-file check**: any `missing-here` file is fatal.
- **Regeneration step**: runs `npm run regenerate` in the frontend with inherited stdio. It is skipped only under `--dry`.
- **Post-check**: after regeneration, re-reads each shared file on both sides and fails if they differ.

## Relationships
- `./spec-identity`: supplies `SHARED_FILES` (backend and frontend path per file), `THIS_REPO` (key for this side's path), and `hashFile`.
- `./paired-frontend-path`: supplies `resolveFrontendPath()` and `DEFAULT_FRONTEND_PATH`, which is used in the error message.
- `./linked-worktree`: supplies `writesIntoMainFromWorktree(cwd, frontendRoot)` for the worktree guard.
- `../cli`: supplies `hasFlag` for `--dry` and `--forced`.

## Notes
- Regeneration is deliberately unconditional and not a flag. Switching the backend a pair points at can leave nothing to copy while the frontend's generated REST client (`contracts/rest.generated/*`) is still stale.
- The post-copy equality check runs after regeneration on purpose. It catches the frontend's `prettier:fix` reformatting a shared file, which would otherwise fork the repos silently. The error points to that repo's `.prettierignore`.
- If regeneration fails, the copy is not rolled back. The error message lists the manual steps: `npm run regenerate`, then `npm run check:pairing` in the frontend.
- The script runs at module top level with no exported API. Order matters: path resolution, worktree guard, staleness gates, copy, report, regenerate, verify.
- Copy and compare paths are resolved from `process.cwd()`, so run it from the backend repo root.
