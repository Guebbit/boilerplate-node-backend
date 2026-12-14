---
source: tests/unit/scripts/docker/backup-secret-file.test.ts
source_sha256: ab85133c7126197081fff163cafae5992b14fa340006649d51d6d4bfecfde6e3
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:24:35.440010+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docker/backup-secret-file.test.ts

## Purpose
Unit tests for how the backup script resolves the heartbeat token from `BACKUP_HEARTBEAT_TOKEN_FILE`. The script is sourced in real bash (via `spawnSync`), because the behavior under `set -e` is what matters: an unreadable named file must end the process rather than log and continue.

## Key elements
- `COMMON` — absolute path to `docker/backup/common.sh`, resolved from `__dirname`.
- `sandbox` — per-test temp directory created in `beforeEach` (`mkdtempSync`) and removed in `afterEach`.
- `resolveToken(variables)` — runs `bash -c 'source common.sh; printf "|%s|" "$HEARTBEAT_TOKEN"'` with an environment of only `PATH` plus the given variables. The bars make a trailing newline visible in stdout.
- `tokenFile(content)` — writes exact bytes to `<sandbox>/token` and returns the path.
- Test cases under `describe('BACKUP_HEARTBEAT_TOKEN_FILE')`:
  - The file is read and wins over `BACKUP_HEARTBEAT_TOKEN`.
  - Exactly one trailing newline is dropped (`token\n\n` yields `token\n`).
  - A CRLF ending is dropped as one newline (`token\r\n` yields `token`).
  - An empty file leaves the plain variable in effect.
  - A missing file gives a non-zero exit status, with the file path in stdout. The plain variable does not stand in, and `|plain|` is not printed.

## Relationships
This file has no graph neighbors and does not import any project modules. It only uses Node built-ins (`node:child_process`, `node:fs`, `node:os`, `node:path`) and refers to the script under test by file path.

## Notes
- The child environment is deliberately minimal (`PATH` plus the supplied variables), so the host's `BACKUP_*` variables cannot leak in.
- The missing-file test checks `stdout`, not `stderr`, for the file name, so the script's error message must go to stdout.
- The tests need `bash` on `PATH`. They use Jest/Vitest-style globals (`describe`, `it`, `expect`, `beforeEach`, `afterEach`) without importing them.
