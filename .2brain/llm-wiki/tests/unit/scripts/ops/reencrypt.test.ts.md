---
source: tests/unit/scripts/ops/reencrypt.test.ts
source_sha256: 2b24f39144ba6963e317ffd2aa8874b68ba4cead78102c452b7b73188ccd42ee
context_sha256: 822e16deea47c41856672956b6a85b16d62d0e696402352569816656996b0d6b
generated_at: 2026-12-14T14:15:24.499600+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/ops/reencrypt.test.ts

## Purpose
Unit tests for `scripts/ops/reencrypt.ts`, exercised through its real entry point with `--dry-run`. The per-module walks are stubbed, so the tests cover only what the script does with their reports: the info-level log rows it emits and the process exit code it leaves. What each walk actually finds is tested in the modules' own `reencrypt.test.ts`.

## Key elements
- `mockWalks`: mutable list of stubbed `(dryRun) => Promise<ReencryptReport>` functions. A getter on the mocked `enabledModules` maps it to `{ reencrypt }` objects, so each case sets it before loading the script.
- `runDry()`: sets `process.argv` to `--dry-run` and imports the script inside `jest.isolateModulesAsync`, so each case runs it once on a fresh module registry. It polls (via `setImmediate`, up to 200 turns) until the mocked `stopDatabase` has been called, which is the script's last step, and throws if that never happens. It returns the first arguments of all `logger.info` calls.
- Module mocks:
  - `src/modules` (`enabledModules`)
  - `@infrastructure/runtime/database` (`startJob`, `stopDatabase`)
  - `@infrastructure/adapters/logger`
  - `@app/config` (`assertProcessConfig`)
  - `@app/development-doubles` (`loadDevelopmentDoubles`)
- `afterEach`: restores `process.exitCode` and `process.argv` to the values captured at load (`ORIGINAL_EXIT_CODE`, `ORIGINAL_ARGV`) and calls `jest.clearAllMocks()`.
- Test cases:
  - **All readable:** the logged row has `dryRun: true`, `rewritten: 0`, `found` flattened to `{field, label, count}` rows and `unreadable: []`. The exit code is unchanged.
  - **Unreadable values:** the `unreadable` entries (`field`, `documentId`) are logged and `process.exitCode` is `1`.

## Relationships
- Tests `scripts/ops/reencrypt.ts` by importing it directly.
- Uses the `ReencryptReport` type from `src/infrastructure/security/reencrypt.ts` for the stubbed walk results.
- Replaces `src/infrastructure/runtime/database.ts` (`startJob`/`stopDatabase`), `src/infrastructure/adapters/logger.ts` and `src/app/config.ts` with mocks.
- Uses `asStub` from `tests/support/stub.ts` to type the logged entries.

## Notes
- Field names such as `users.twoFactorMethods.secret` must appear as values in a row (`field`) and never as object keys. The test asserts this because a key containing `secret` would be redacted by the logger.
- Only the `--dry-run` path is covered.
- The environment gate and development doubles are mocked here because they are covered by a separate `run-script.test.ts`.
