---
source: scripts/setup/index.ts
source_sha256: 850e4bbb07509b116d09ed89881bbfc88c0077b774346d07c982187b903991dd
context_sha256: 5278caf83378d5c130e5ac6f8f7dd4695d561d9a3e393929a9f3c9aefc84f6b2
generated_at: 2026-12-14T07:25:53.317301+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/setup/index.ts

## Purpose
Entry point for `npm run setup`. Takes a fresh clone to a usable `.env` in one command: it creates `.env` from `.env-example` if missing, then fills every still-placeholder secret with a freshly generated random value. It prints only key names, never values.

## Key elements
- `ENV_EXAMPLE` / `ENV_FILE`: paths to the committed `.env-example` template and the gitignored local `.env`, both under the repo root.
- `ensureEnvironmentFile()`: copies the template to `.env` only if `.env` does not exist. It returns `true` if it created the file. It uses `COPYFILE_EXCL`, so it fails rather than overwrite a `.env` that appears between the existence check and the copy.
- `writeSecretFile(target, content)`: writes atomically (temp file `<target>.tmp-<pid>`, then rename) with mode `0600`, creating the parent directory if needed.
- Top-level script flow (runs on import/execution, with no exported API):
  1. Ensure `.env` exists and log `[setup] .env created from .env-example.` if it was created.
  2. Read `.env`.
  3. Call `fillPlaceholders(before, fillableKeys())`.
  4. If any keys were filled, write the file and log `[setup] filled: <names>`. Otherwise log that nothing needed filling and leave the file untouched.

## Relationships
- `../modules-on-disk` supplies `REPO_ROOT` (imported as `ROOT`), which is used to locate `.env-example` and `.env`.
- `./required-keys` supplies `fillableKeys()`, the list of placeholder secrets the boot gate would refuse. Per the header comment, it is derived from the enabled modules and app-level checks, so a new module's secret is covered automatically.
- `./environment-file` supplies `fillPlaceholders(content, keys)`, which returns the updated `content` and the `filled` key names. This file only reads and writes around it.

## Notes
- The script is idempotent. It never overwrites an existing `.env`, and re-running it writes nothing once all secrets are set.
- The header comment says each generated value is a fresh `randomBytes(32)`. That generation happens inside `fillPlaceholders`, not in this file.
- Run it with `tsx` (shebang `#!/usr/bin/env tsx`).
