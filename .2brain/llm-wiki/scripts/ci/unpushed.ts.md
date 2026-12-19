---
source: scripts/ci/unpushed.ts
source_sha256: 2ac40043fab91061877109034d2dbf01299fda9ee29f0604d9244225a6cdc6fe
context_sha256: e9a47e9b831f3cc4f465a66eb878be19187c26b9f0904cc507cf97dafddb8ecf
generated_at: 2026-12-19T04:26:21.770896+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ci/unpushed.ts

## Purpose
A CLI script (`npm run check:unpushed`) that warns, but never fails, when local commits have waited more than a day to be pushed to `origin`. The age is measured from the oldest commit that no `origin` branch has. The aim is to avoid reviewers reading stale code and to avoid losing unpushed work. The file says the frontend carries a byte-identical copy.

## Key elements
- `unpushedWarning(committedAt, now)` is the only export.
  - `committedAt` holds commit times in epoch seconds. `now` is in epoch milliseconds.
  - It returns a warning string of the form `N commit(s) not on origin, the oldest H h old: push the branch.`
  - It returns `undefined` when the list is empty or the oldest commit is under 24 hours old.
- `HOUR_MS` and `WARN_AFTER_HOURS` (24) are module constants.
- The entry-point block runs git through `execFileSync`.
  - It checks that a remote named `origin` exists.
  - It runs `git log HEAD --not --remotes=origin --format=%ct` to collect the commit times that origin lacks.
  - It passes those times to `unpushedWarning` and logs either `[unpushed] nothing waits for a push.` or `[unpushed] warning: ...`.

## Relationships
- `tests/unit/scripts/ci/unpushed.test.ts` imports `unpushedWarning` and tests it directly. The entry-point guard means the import runs no git commands.

## Notes
- The git logic only runs when `process.argv[1]` has the basename `unpushed.ts` and the `CI` environment variable is unset. Under CI, or when imported, nothing runs.
- With no `origin` remote, the time list is empty and the script prints the "nothing waits" message.
- The script only logs, via `console.info`, and sets no failing exit code of its own.
