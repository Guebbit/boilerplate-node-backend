---
source: scripts/ops/reencrypt.ts
source_sha256: eb582d51c7b8736f823191c7a5f70cdf19fe4b2d1a69cfb3436073442fda74c4
context_sha256: 9e574dc4ed6bde0ee9e4b0549c7a52e2891fb58e74dde35fd99a0660109edc69
generated_at: 2026-12-14T07:22:13.530728+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ops/reencrypt.ts

## Purpose
A manually run ops script (`npm run tool -- reencrypt`) that re-encrypts every stored secret onto the newest key of its ring. A key rotation prepends a new key and keeps the old one so existing rows still decrypt, but nothing else moves those rows, so the old key can't be dropped until this runs. Run it after the rotation deploy, then remove the old key entry.

## Key elements
- `dryRun`: true when invoked with `--dry-run` (via `hasFlag`). A dry run writes nothing but decrypts every value. It reports per-field counts by key label, lists values no ring key opens (field and document id, never the value), and exits 1.
- `walks`: the `reencrypt` function of every enabled module that defines one, in registration order. The file names no module, so a removed module takes its walk with it.
- `runAll(remaining, total)`: runs the walks sequentially so two never contend for the same collection, folding results together with `mergeReports` starting from `emptyReport()`.
- `main()`: calls `startJob()`, runs all walks, then logs "Re-encryption finished." with `dryRun`, `rewritten`, `found` and `unreadable`. Sets `process.exitCode = 1` if any value is unreadable.
- Entry point: `void runScript(undefined, main, stopDatabase)`. There is no job name because it is never scheduled.

## Relationships
- `src/modules.ts`: supplies `enabledModules`; each module's optional `reencrypt` walk does the actual work.
- `src/infrastructure/security/reencrypt.ts`: provides `emptyReport`, `mergeReports` and the `ReencryptReport` type.
- `scripts/run-script.ts`: `runScript` wraps `main` and calls `stopDatabase` on cleanup. Per the file's comments, it never rejects.
- `scripts/cli.ts`: provides `hasFlag` for `--dry-run`.
- `src/infrastructure/runtime/database.ts`: provides `startJob` (connect) and `stopDatabase`.
- `src/infrastructure/runtime/mongoose-boot.ts` and `src/infrastructure/config/dotenv.ts`: imported for side effects. Both must load before any model.
- `src/infrastructure/adapters/logger.ts`: logs the final report.
- `tests/unit/scripts/ops/reencrypt.test.ts`: the unit test for this script. The other listed test files are graph neighbors, and no interaction is visible in this file.

## Notes
- It is safe to repeat. A value already on the newest key is not touched, so a second run writes nothing.
- Run `--dry-run` after a database restore. A database restored without the key it was written under fails there.
- Failure is reported through `process.exitCode` rather than a rejected promise.
- `found` is logged as rows (`{ field, label, count }`) rather than an object keyed by field. A label like `users.twoFactorMethods.secret` looks like a sensitive key to the log redactor and would print as `[REDACTED]`.
- Import order matters. `mongoose-boot` is imported before any model loads because Mongoose defaults are read at schema build.
- It has no `docker/crontab` entry, because a rotation is an event and not a cadence.
- See `docs/understand/security.md#database-credential-and-key-rotation`.
