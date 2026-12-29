---
source: scripts/setup/index.ts
source_sha256: f1e9d39553ba87bb631baaf27b73aa1b624a221d89e179dc7e452b6a4de96268
context_sha256: 5278caf83378d5c130e5ac6f8f7dd4695d561d9a3e393929a9f3c9aefc84f6b2
generated_at: 2026-12-29T05:56:06.035098+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/setup/index.ts

## Purpose
Executable script behind `npm run setup` (B11b). It takes a fresh clone to a usable `.env` in one command. It creates `.env` from the template, fills in placeholder secrets with generated values, and gives Prometheus its own copy of the metrics token. It prints only key names, never values.

## Key elements
- `ENV_EXAMPLE`, `ENV_FILE`, `METRICS_TOKEN_FILE`: paths under the repo root. These are `.env-example`, `.env` and `tmp/secrets/prometheus-metrics-token`.
- `ensureEnvironmentFile()`: copies `.env-example` to `.env` only if `.env` is missing. It returns whether it created the file. It copies with `COPYFILE_EXCL`, so it fails rather than overwrite a `.env` that appears between the check and the copy.
- `writeSecretFile(target, content)`: creates the parent directory, writes to a temp file (`<target>.tmp-<pid>`) with mode `0600`, then renames it over the target, so the write is atomic.
- Top-level flow (runs on import, with no exported API):
  1. Ensure `.env` exists and log if it was created.
  2. Read `.env` and call `fillPlaceholders(before, fillableKeys())`.
  3. Write `.env` back only if some keys were filled, and log the filled key names. Otherwise log that nothing needed filling.
  4. Write `NODE_METRICS_TOKEN` from the filled content to the Prometheus token file. It writes an empty string if the key is missing.

## Relationships
- `./environment-file`: provides `fillPlaceholders`, which generates values and reports which keys changed, and `readEnvironmentValue`, which reads the token back out.
- `./required-keys`: `fillableKeys()` supplies the list of secrets to fill. Per the header comment, it derives this from the enabled modules and app-level checks.
- `../modules-on-disk`: supplies `REPO_ROOT`, which this file uses as `ROOT` to build all paths.
- The Prometheus token file is consumed outside this file. The header comment says `docker/observability/prometheus.app-scrape.yaml` reads it as `credentials_file`, and `compose.override.yaml` mounts it.

## Notes
- The token file is written on every run, even when nothing was filled. Without it, Docker or Podman would create a directory at the bind-mount path, and Prometheus could not read it.
- The script never overwrites an existing `.env`. It only replaces placeholder values, and a re-run leaves `.env` untouched when nothing needs filling.
- Per the header comment, new module secrets are covered automatically when their rule has `minBytes`. Each secret gets a fresh `randomBytes(32)` value.
