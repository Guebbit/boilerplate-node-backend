---
source: tests/unit/scripts/ops/reencrypt.test.ts
source_sha256: 2b24f39144ba6963e317ffd2aa8874b68ba4cead78102c452b7b73188ccd42ee
context_sha256: 93f8e748e0bded8cbb23edf80114d6575142c51322c0317f7df4a1837dde6800
generated_at: 2026-12-14T09:30:01.893406+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/ops/reencrypt.test.ts

## Purpose
Unit tests for `scripts/ops/reencrypt.ts`, exercised through its real entry point (loaded as `npm run tool -- reencrypt --dry-run` would). The module walks themselves are stubbed, so the tests cover only what the script does with their reports: which walks it runs, what it logs, and the exit code it leaves. What each walk actually finds is covered by the modules' own `reencrypt.test.ts`.

## Key elements
- `mockWalks`: mutable array of `(dryRun) => Promise<ReencryptReport>` functions. Each case sets it before loading the script. The mocked `src/modules` exposes it through a getter as `enabledModules` (`{ reencrypt }` entries).
- Module mocks: `@infrastructure/runtime/database` (`startJob`, `stopDatabase`), `@infrastructure/adapters/logger` (`info`/`warn`/`error`/`debug`), `@app/config` (`assertProcessConfig`) and `@app/development-doubles` (`loadDevelopmentDoubles`).
- `runDry()`: sets `process.argv` to include `--dry-run` and imports the script inside `jest.isolateModulesAsync`, so each case runs it once. It polls with `setImmediate` (up to 200 ticks) until `stopDatabase` has been called, which is the script's last step, and otherwise throws. It returns the entries logged at info level.
- `afterEach`: restores `process.exitCode` and `process.argv` and calls `jest.clearAllMocks()`.
- Test "logs the counts as rows and exits 0 when every value is readable": expects the logged entry to match `{ dryRun: true, rewritten: 0, found: [{ field, label, count }], unreadable: [] }`, and the exit code to be unchanged.
- Test "lists what no ring key opens and exits 1": expects `unreadable` entries of `{ field, documentId }` to be logged and `process.exitCode` to be `1`.

## Relationships
- Imports and runs `scripts/ops/reencrypt.ts`, the unit under test.
- Types its stubbed walks with `ReencryptReport` from `src/infrastructure/security/reencrypt`.
- Replaces `src/infrastructure/runtime/database` and `src/infrastructure/adapters/logger` with mocks, and reads the logger's `info` calls to assert on output.
- Replaces `@app/config` (`src/app/config.ts`) with a stub, along with `@app/development-doubles`, so the environment gate and development doubles do not run.
- Uses `asStub` from `tests/support/stub.ts` to type the logged entries.

## Notes
- Field names are logged as values of a row (`field`), never as object keys. The test asserts this because a key containing `secret` would be redacted by the logger.
- The script is loaded in a fresh module registry per case, so the module-level state of one run does not leak into the next.
- Only the `--dry-run` path is covered here.
