---
source: scripts/ops/reencrypt.ts
source_sha256: 413aae2c861611f7e9b58fa51313461e0a31f15be9127924ac630c8ee97b5fb3
context_sha256: 0fba0a4c533e581e5c8c5dc7b9b3add51d5e5cea4640cfeefc5c3917dab65d20
generated_at: 2026-12-29T05:55:10.938035+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ops/reencrypt.ts

## Purpose
Manual ops script (`npm run tool -- reencrypt`) that re-encrypts every stored secret onto the newest key of its ring. A key rotation prepends a new key and keeps the old one so old rows still decrypt, but nothing else migrates those rows, so the old key can't be dropped until this runs. Run it after the rotation deploy, then remove the old key entry.

## Key elements
- `dryRun`: true when `--dry-run` is passed (via `hasFlag`). A dry run writes nothing but still decrypts every value. It reports per-field counts on each key label and lists values no ring key opens (field and document id, never the value).
- `walks`: the `reencrypt` function of each enabled module that defines one, in registration order. The file names no module itself.
- `runAll(remaining, total)`: runs the walks sequentially, so two never contend for the same collection. It folds each result in with `mergeReports`, starting from `emptyReport()`.
- `main`: calls `startJob()`, runs all walks, then logs `Re-encryption finished.` with `dryRun`, `rewritten`, `skipped`, `found` and `unreadable`. It sets `process.exitCode = 1` if any value was unreadable.
- Entry point: `void runScript(undefined, main, stopDatabase)`. It passes no job name because the script is run by hand, not scheduled.

## Relationships
- `scripts/cli.ts`: provides `hasFlag` for `--dry-run`.
- `scripts/run-script.ts`: provides `runScript`, which wraps `main` and cleans up with `stopDatabase`. Failure is reported via `process.exitCode`.
- `src/infrastructure/security/reencrypt.ts`: provides `emptyReport`, `mergeReports` and the `ReencryptReport` type.
- `src/modules.ts`: provides `enabledModules`, whose `AppModule.reencrypt` walks are collected.
- `src/infrastructure/runtime/database.ts`: provides `startJob` (connect) and `stopDatabase` (shutdown).
- `src/infrastructure/runtime/mongoose-boot.ts`: imported for its side effects, before any model loads.
- `src/infrastructure/config/dotenv.ts`: imported for its side effects (environment loading).
- `src/infrastructure/adapters/logger.ts`: provides the `logger` used for the final report.
- `tests/unit/scripts/ops/reencrypt.test.ts`: unit tests for this script.

## Notes
- Safe to repeat: a value already on the newest key is not touched, so a second run writes nothing.
- Import order matters. `mongoose-boot` must load before any model because Mongoose defaults are read at schema build.
- The `found` counts are logged as `{ field, label, count }` rows rather than an object keyed by field. Labels like `users.twoFactorMethods.secret` count as sensitive key names to the log redactor and would print as `[REDACTED]`.
- Run `--dry-run` after a restore. A database restored without the key it was written under shows up as unreadable and gives exit code 1.
- There is no `docker/crontab` entry, because a rotation is an event rather than a cadence.
- See `docs/understand/security.md#database-credential-and-key-rotation`.
