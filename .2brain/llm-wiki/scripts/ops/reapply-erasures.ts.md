---
source: scripts/ops/reapply-erasures.ts
source_sha256: c5dc325df5ead23a6f0bb3e3f5b1a7f3d2327a056265d172823e711e4987634b
context_sha256: 8e7cfa89efffa36c0bbcb18bd5297e2b362c9b6baf6174f50f8856498920188b
generated_at: 2026-12-14T10:11:20.538873+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ops/reapply-erasures.ts

## Purpose
A manually run ops script (`npm run tool -- ops:reapply-erasures --since <time>`) that re-erases accounts named in the erasure ledger after an older snapshot has been restored. A restore brings back accounts erased after the snapshot, and the ledger (`erasureledgers`) outlives the oldest backup, so it still knows them. It must run on the restored database, with the app, worker, worker-heavy and cron stopped, before the stack starts. The ledger in that database must be the live one or the newest snapshot's, never the restored copy.

## Key elements
- `requiredSince()` — reads `--since` via `flagValue`. Throws a usage error if it is missing or unparseable, so a wrong replay window is never guessed.
- `drainAuditSink(report)` — waits 1 second before resolving with the report. This lets the fire-and-forget restoration-log audit row reach Mongo before the connection closes. The audit LOG line is written synchronously and is authoritative either way.
- `replay(since)` — registers `enabledModules`, calls `startJob()`, boots i18n with the modules' `locales` directories, then runs `reapplyErasures({ since, by, snapshot })` and drains the audit sink. It runs the real erasure cascade (every module's erase hook), as the scheduled purge does.
- `main()` — validates `--since`, runs the replay, and logs the headline counts (`countsOf(report)`) and the full report (`Accounts by outcome.`, which lists every id). Sets the exit code to 1 if `report.failed` is non-empty.
- Entry point — `runScript(undefined, main, …)` with no job name, since the script is never scheduled. Cleanup calls `stopDatabase()` and `stopQueue()`.

Flags: `--since` (required, ISO time), `--snapshot` (restic snapshot id, for the restoration log), `--by` (who restored; defaults to the OS user).

## Relationships
- `src/modules/account/services/erasure-ledger.ts` — provides `reapplyErasures`, `countsOf` and the `ReapplyReport` type. This is where the replay logic lives.
- `scripts/run-script.ts` — `runScript` wraps `main` and the cleanup. It never rejects, and failure is reported through the exit code.
- `scripts/cli.ts` — supplies `flagValue` for flag parsing.
- `src/infrastructure/runtime/database.ts` — `startJob` connects the database and `stopDatabase` closes it.
- `src/infrastructure/runtime/mongoose-boot.ts` and `src/infrastructure/config/dotenv.ts` — imported for side effects. They must load before any model, because Mongoose defaults are read at schema build.
- `src/infrastructure/adapters/queue.ts` — `stopQueue` on shutdown.
- `src/infrastructure/adapters/logger.ts` — supplies the `logger` used to log the results.
- `src/infrastructure/i18n` (`index.ts`, `boot.ts`) — `bootI18n` is imported from the i18n index.
- `src/kernel/registry.ts` and `src/modules.ts` — `registerModules`, `enabledModules` and `enabledModuleDirectories`.
- `tests/unit/scripts/ops/reencrypt.test.ts` — listed as a graph neighbor. Nothing in this file shows a direct interaction with it.

## Notes
- The script is idempotent. An account already erased is skipped, and failures are retried by rerunning.
- The exception is the final sweep of held jobs that name an erased account's address. It runs once more after the outbox has settled, because step 4 re-sends restored outbox rows, which can hold a new job for an erased address. It needs the addresses of the accounts erased in this run. If a sweep throws, its account is listed under `failed` and the exit code is non-zero. The fix is to restore again and rerun, since the restored accounts bring their addresses back.
- The script exits non-zero whenever any account could not be erased.
- Further operator steps are in `docs/operate/backups.md#restoring`.
