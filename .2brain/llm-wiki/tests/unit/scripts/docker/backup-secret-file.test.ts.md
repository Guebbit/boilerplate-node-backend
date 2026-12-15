---
source: tests/unit/scripts/docker/backup-secret-file.test.ts
source_sha256: ab85133c7126197081fff163cafae5992b14fa340006649d51d6d4bfecfde6e3
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T14:10:07.228860+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docker/backup-secret-file.test.ts

## Purpose
Unit tests for how `docker/backup/common.sh` reads the heartbeat token from `BACKUP_HEARTBEAT_TOKEN_FILE`. The script is sourced by real bash (not reimplemented in TypeScript), because the behavior under `set -e` matters: an unreadable named file must terminate the process rather than log and continue. The rules mirror those of `secret-files.ts`, as stated in the file's header comment.

## Key elements
- `COMMON`: absolute path to `docker/backup/common.sh`, resolved from `__dirname`.
- `sandbox`: per-test temp directory, created in `beforeEach` with `mkdtempSync` and removed in `afterEach`.
- `resolveToken(variables)`: runs `bash -c 'source common.sh; printf "|%s|" "$HEARTBEAT_TOKEN"'` via `spawnSync`. The environment is only `PATH` plus the supplied variables. The bars around the output make trailing newlines visible.
- `tokenFile(content)`: writes the exact bytes to `<sandbox>/token` and returns the path.
- Test cases in `describe('BACKUP_HEARTBEAT_TOKEN_FILE')`:
  - The file is read and wins over `BACKUP_HEARTBEAT_TOKEN`.
  - Exactly one trailing newline is dropped (`'token\n\n'` gives `|token\n|`).
  - A CRLF ending counts as one newline (`'token\r\n'` gives `|token|`).
  - An empty file leaves the plain variable in effect.
  - A missing file gives a non-zero exit status and the path appears in stdout. The plain variable does not stand in (`|plain|` is absent).

## Relationships
No graph neighbors; the file has no tracked dependency-graph links. It uses Jest-style globals (`describe`, `it`, `expect`, `beforeEach`, `afterEach`) without importing them, and Node built-ins (`child_process`, `fs`, `os`, `path`).

## Notes
- It requires `bash` on `PATH`. The child process gets a minimal environment, so ambient variables like `BACKUP_HEARTBEAT_TOKEN` cannot leak in.
- The missing-file test checks `stdout`, not `stderr`, for the file name. This implies the script prints its error message to stdout.
