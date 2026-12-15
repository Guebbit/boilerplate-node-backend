---
source: scripts/ops/reencrypt.ts
source_sha256: eb582d51c7b8736f823191c7a5f70cdf19fe4b2d1a69cfb3436073442fda74c4
context_sha256: 0fba0a4c533e581e5c8c5dc7b9b3add51d5e5cea4640cfeefc5c3917dab65d20
generated_at: 2026-12-14T10:11:33.763007+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ops/reencrypt.ts

## Purpose
A manually run ops script (`npm run tool -- reencrypt`) that re-encrypts every stored secret onto the newest key of its ring. A key rotation prepends a new key and keeps the old one so existing rows still decrypt. Nothing else migrates those rows, so this script must run after the rotation deploy before the old key entry can be dropped.

## Key elements
- `dryRun` — true when `--dry-run` is passed (via `hasFlag`). Dry-run writes nothing but decrypts every value.
- `walks` — the `reencrypt` function of each enabled module that defines one, in registration order. The file names no module itself.
- `runAll(remaining, total)` — runs the walks sequentially, so two never contend for the same collection. It folds their results together with `mergeReports`, starting from `emptyReport()`.
- `main()` — calls `startJob()`, runs all walks, then logs `'Re-encryption finished.'` with `dryRun`, `rewritten`, `found` and `unreadable`. It sets `process.exitCode = 1` if any value was unreadable.
- Entry point — `void runScript(undefined, main, stopDatabase)`.

## Relationships
- `src/modules.ts` — supplies `enabledModules`; each module's optional `reencrypt` walk is collected into `walks`.
- `src/infrastructure/security/reencrypt.ts` — supplies `emptyReport`, `mergeReports` and the `ReencryptReport` type.
- `src/infrastructure/runtime/database.ts` — supplies `startJob` (connect) and `stopDatabase` (cleanup passed to `runScript`).
- `src/infrastructure/runtime/mongoose-boot.ts` and `src/infrastructure/config/dotenv.ts` — imported for side effects before anything else.
- `src/infrastructure/adapters/logger.ts` — logs the final report.
- `scripts/run-script.ts` — `runScript` wraps `main`. It is passed no job name because this is never scheduled.
- `scripts/cli.ts` — supplies `hasFlag`.
- `tests/unit/scripts/ops/reencrypt.test.ts` — unit test for this script.

## Notes
- The script is idempotent: a value already on the newest key is not touched, so a second run writes nothing.
- `--dry-run` prints per-field counts for each key label. It then lists the fields and document ids (never the values) that no ring key opens, and exits 1. Run it after a database restore to detect data that came back without the key it was written under.
- Failures are reported through `process.exitCode` rather than a rejected promise (`runScript` never rejects).
- The report's `found` is flattened into `{ field, label, count }` rows. A field label like `users.twoFactorMethods.secret` would otherwise be treated as a sensitive key by the log redactor and print as `[REDACTED]`.
- `mongoose-boot` must be imported before any model loads, because Mongoose defaults are read at schema build.
- There is no `docker/crontab` entry, since a rotation is an event rather than a cadence.
- Background: `docs/understand/security.md#database-credential-and-key-rotation`.
