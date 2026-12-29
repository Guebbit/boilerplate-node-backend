---
source: scripts/ops/reapply-erasures.ts
source_sha256: 78ef66b58e4d7386e7bde5aadbb7779e1dcdff8f59d21c0a2184b3808bf7a0b1
context_sha256: 28655e88b323f280c4e2bee8c3a04112522bb1368e2016ca35e0d70de8bd5a9f
generated_at: 2026-12-29T05:55:02.486377+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ops/reapply-erasures.ts

## Purpose
A manual, post-restore operations script (`npm run tool -- ops:reapply-erasures --since <time>`). After an older snapshot is restored, accounts erased since that snapshot come back. This script replays the erasure ledger (`erasureledgers`), which outlives the oldest backup, and erases those accounts again. It must be run by a person on the restored database, with the app, worker, worker-heavy and cron stopped, before the stack starts. The ledger in that database must be the live one or the newest snapshot's, never the restored copy.

## Key elements
- `requiredSince()` – reads `--since` via `flagValue` and returns a `Date`. It throws a usage error if the flag is missing or unparseable, so a wrong window is never guessed.
- `drainAuditSink(report)` – waits 1 second before resolving with the report. This gives the fire-and-forget restoration-log row time to reach Mongo before the connection closes. The audit log line is written synchronously and is the authoritative record.
- `replay(since)` – registers the enabled modules, so the real erasure cascade (every module's erase hook) runs. It then calls `startJob()`, boots i18n from the modules' `locales` directories, and runs `reapplyErasures({ since, by, snapshot })`. Last, it calls `drainAuditSink`.
- `main()` – validates `--since`, runs the replay, and logs two entries: a headline with the counts from `countsOf(report)`, then every account id by outcome. It sets `process.exitCode = 1` if `report.failed` is non-empty.
- The entry point calls `runScript(undefined, main, cleanup)`. It passes no job name, and cleanup stops the database, queue and cache.

Flags: `--since <ISO time>` (required), `--snapshot <id>` (restic snapshot, for the restoration log), `--by <name>` (who restored; defaults to the OS user).

## Relationships
- `scripts/run-script.ts` – provides `runScript`, which wraps `main` and runs the cleanup. It never rejects, and failures are reported through `process.exitCode`.
- `scripts/cli.ts` – provides `flagValue` for reading `--since`, `--by` and `--snapshot`.
- `src/modules/account/services/erasure-ledger.ts` – provides `reapplyErasures`, `countsOf` and the `ReapplyReport` type. This is where the replay logic lives.
- `src/infrastructure/runtime/database.ts` – provides `startJob` and `stopDatabase`.
- `src/infrastructure/adapters/queue.ts` and `src/infrastructure/adapters/cache.ts` – provide `stopQueue` and `stopCache`, called during cleanup.
- `src/infrastructure/adapters/logger.ts` – provides the `logger` used for result output.
- `src/infrastructure/config/dotenv.ts` and `src/infrastructure/runtime/mongoose-boot.ts` – side-effect imports. `mongoose-boot` must load before any model, because Mongoose defaults are read at schema build.
- `src/infrastructure/i18n` (`index.ts`, `boot.ts`) – `bootI18n` loads the locales.
- `src/kernel/registry.ts` and `src/modules.ts` – supply `registerModules`, `enabledModules` and `enabledModuleDirectories`.
- `tests/unit/scripts/ops/reencrypt.test.ts` – a related test file in the graph. Nothing in this file shows how it interacts with this script.

## Notes
- Safe to repeat. Already-erased accounts are skipped, and failures are retried by running again.
- The exception is the final sweep. After the outbox settles, it deletes held jobs that name an erased account's address. Step 4 re-sends restored outbox rows, which can create a new job for an erased address. The sweep needs the addresses of accounts erased in this run. If it throws, the account is listed under `failed` and the script exits non-zero. The fix is to restore again and rerun, because the restored accounts bring their addresses back.
- The script exits non-zero whenever any account could not be erased.
- Further operating details are in `docs/operate/backups.md#restoring`.
