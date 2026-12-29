---
source: scripts/ops/reencrypt.ts
source_sha256: 413aae2c861611f7e9b58fa51313461e0a31f15be9127924ac630c8ee97b5fb3
context_sha256: 9e574dc4ed6bde0ee9e4b0549c7a52e2891fb58e74dde35fd99a0660109edc69
generated_at: 2026-12-29T05:08:36.238719+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ops/reencrypt.ts

## Purpose
A manually run ops script (`npm run tool -- reencrypt`) that re-encrypts every stored secret onto the newest key of its key ring. A key rotation prepends a new key and keeps the old one so existing rows still decrypt, but nothing else migrates those rows. Without this script the old key can never be dropped. Run it after the rotation deploy, then remove the old key entry.

## Key elements
- `dryRun`: true when `--dry-run` is passed (via `hasFlag`). A dry run writes nothing but still decrypts every value. It reports counts per field and key label, lists values no ring key can open (field and document id, never the value), and exits 1 if any exist.
- `walks`: the `reencrypt` function of each enabled module (`appModule.reencrypt`), in registration order. Modules without one are skipped.
- `runAll(remaining, total)`: runs the walks sequentially so two never contend for the same collection. It folds each result into the running total with `mergeReports`, starting from `emptyReport()`.
- `main()`: calls `startJob()`, runs all walks, then logs "Re-encryption finished." with `dryRun`, `rewritten`, `skipped`, `found` and `unreadable`. It sets `process.exitCode = 1` if anything is unreadable.
- Entry point: `void runScript(undefined, main, stopDatabase)`.

## Relationships
- `src/modules.ts`: supplies `enabledModules`. The script names no module itself, so a removed module takes its walk with it.
- `src/infrastructure/security/reencrypt.ts`: supplies `emptyReport`, `mergeReports` and the `ReencryptReport` type used to aggregate results.
- `scripts/run-script.ts`: `runScript` wraps `main`. It is passed no job name and `stopDatabase` as cleanup. Failure is reported through `process.exitCode`.
- `scripts/cli.ts`: provides `hasFlag` for `--dry-run`.
- `src/infrastructure/runtime/database.ts`: provides `startJob` (connect) and `stopDatabase` (cleanup).
- `src/infrastructure/runtime/mongoose-boot.ts` and `src/infrastructure/config/dotenv.ts`: side-effect imports that load env config and set Mongoose defaults.
- `src/infrastructure/adapters/logger.ts`: used for the final summary log.
- `tests/unit/scripts/ops/reencrypt.test.ts`: the unit test for this script.

## Notes
- The import order matters. `mongoose-boot` must load before any model, because Mongoose defaults are read at schema build time.
- Safe to repeat: a value already on the newest key is not touched, so a second run writes nothing.
- `found` is logged as an array of `{ field, label, count }` rows rather than an object keyed by field. A field label such as `users.twoFactorMethods.secret` would be treated as a sensitive key by the log redactor and print as `[REDACTED]`.
- Not scheduled. A rotation is an event, not a cadence, so there is no `docker/crontab` entry.
- Run `--dry-run` after a database restore. A database restored without the key it was written under fails there.
