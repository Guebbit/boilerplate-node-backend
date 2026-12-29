---
source: scripts/setup/index.ts
source_sha256: e26063fafad965476168ca4f5695d3ef979146672c3c75e729471fa926b79f53
context_sha256: 5278caf83378d5c130e5ac6f8f7dd4695d561d9a3e393929a9f3c9aefc84f6b2
generated_at: 2026-12-29T05:09:21.418809+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/setup/index.ts

## Purpose
Executable script behind `npm run setup` (B11b). It takes a fresh clone to a usable `.env` in one command. It creates `.env` from `.env-example` if none exists, then replaces placeholder secrets with freshly generated values. It prints only key names, never values.

## Key elements
- `ENV_EXAMPLE` / `ENV_FILE`: paths to the committed `.env-example` template and the gitignored `.env`. Both are under the repo root.
- `ensureEnvironmentFile()`: copies the template to `.env` only when `.env` is missing. It returns `true` if it created the file. The copy uses `COPYFILE_EXCL`, so it fails instead of overwriting a `.env` that appears between the existence check and the copy.
- `writeSecretFile(target, content)`: creates the parent directory if needed, writes to a temp file (`<target>.tmp-<pid>`) with mode `0600`, then renames it over the target. This makes the write atomic.
- Top-level flow (runs on import or execution, with no exported API):
  1. Ensure `.env` exists and log if it was created.
  2. Read `.env`.
  3. Call `fillPlaceholders(before, fillableKeys())`.
  4. Write the result only if `filled` is non-empty, and log `[setup] filled: <names>`. Otherwise log that there is nothing to fill.

## Relationships
- `../modules-on-disk`: supplies `REPO_ROOT`, which is used as `ROOT` to locate `.env` and `.env-example`.
- `./required-keys`: `fillableKeys()` supplies the list of secret keys to fill. Per the header comment, it reads this list from the enabled modules and app-level checks.
- `./environment-file`: `fillPlaceholders(content, keys)` does the substitution. It returns the new `content` and the `filled` key names.

## Notes
- Re-running is idempotent. An existing `.env` is never replaced, and the file is rewritten only when at least one placeholder was filled.
- The header says a new module's secret is covered automatically when its rule has `minBytes`. The header also says each generated value is `randomBytes(32)`. That generation happens outside this file.
- The shebang is `#!/usr/bin/env tsx`, so the script needs `tsx` to run.
