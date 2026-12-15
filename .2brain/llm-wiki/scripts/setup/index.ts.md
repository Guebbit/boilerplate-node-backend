---
source: scripts/setup/index.ts
source_sha256: 8bab7cb8a465dd723a2a3aab5699c9b872b3f8e237dab23718947adfe1f3c53e
context_sha256: 5278caf83378d5c130e5ac6f8f7dd4695d561d9a3e393929a9f3c9aefc84f6b2
generated_at: 2026-12-14T10:15:34.982071+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/setup/index.ts

## Purpose
Implements `npm run setup`: takes a fresh clone to a filled-in `.env` in one command. It creates `.env` from `.env-example` if missing, replaces placeholder secrets with generated random values, and writes a separate copy of the metrics token for Prometheus. It prints only key names, never values.

## Key elements
- `ENV_EXAMPLE`, `ENV_FILE`, `METRICS_TOKEN_FILE`: paths for the template (`.env-example`), the local `.env`, and `tmp/secrets/prometheus-metrics-token`, all relative to the repo root.
- `ensureEnvironmentFile()`: copies `.env-example` to `.env` only if `.env` doesn't exist. It returns whether it created the file. The copy uses `COPYFILE_EXCL`, so it fails rather than overwrite a `.env` that appears between the check and the copy.
- `writeSecretFile(target, content)`: creates the parent directory, writes a temp file (`<target>.tmp-<pid>`) with mode `0600`, then renames it over the target, so the write is atomic.
- Top-level script flow (it runs on import, with no exported API):
  1. Ensure `.env` exists and log if it was created.
  2. Read `.env` and call `fillPlaceholders(before, fillableKeys())`.
  3. Write `.env` back only if any keys were filled, and log the filled key names. Otherwise log that there is nothing to fill.
  4. Write `NODE_METRICS_TOKEN` from the updated content to the Prometheus token file, using an empty string if the value is absent.

## Relationships
- `./required-keys` provides `fillableKeys()`, the list of placeholder secrets to fill. According to the header comment, it is derived from the enabled modules and the app-level checks, so new modules' secrets are covered automatically.
- `./environment-file` provides `fillPlaceholders` (returns the new content and the list of filled keys) and `readEnvironmentValue` (reads `NODE_METRICS_TOKEN` from the content).
- `../modules-on-disk` provides `REPO_ROOT`, imported as `ROOT`, which anchors every path.

## Notes
- The metrics token file is written on every run, even when `.env` needed no changes. Per the header comment, Prometheus reads its scrape credential from this file through a bind mount. If the file is absent, Docker/Podman creates a directory at the mount path instead, and Prometheus then fails to read it.
- A re-run is idempotent for `.env`: the file is not rewritten when nothing was filled.
- The header comment says each filled secret gets a fresh `randomBytes(32)` value. That generation happens outside this file, presumably in `fillPlaceholders`.
- The script runs under `tsx` (shebang `#!/usr/bin/env tsx`).
