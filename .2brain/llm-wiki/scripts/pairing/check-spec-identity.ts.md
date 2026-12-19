---
source: scripts/pairing/check-spec-identity.ts
source_sha256: 65b4102f2408021d31c27cf41076546a4e16fddcd3ff00560a120f26b7bb02b7
context_sha256: b4313083eeb3c9e90d5136c23d13ae978fc71aa61d6bc3d8f40137d3d4e3108f
generated_at: 2026-12-19T06:06:26.346102+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/pairing/check-spec-identity.ts

## Purpose
CLI entry point for the cross-repo contract check (`npm run check:pairing`). It compares the files this backend repo shares with its paired frontend checkout and fails if they have forked. It is wired into `ci.yml` (which checks out the sibling and passes `FRONTEND_PATH`) and into `npm run complete`. The frontend runs the mirror image against `BACKEND_PATH`.

## Key elements
This is a top-level script with no exports. It runs in this order:
- **`siblingRoot`**: the frontend checkout path from `resolveFrontendPath()`. The source is the shell's `FRONTEND_PATH`, then `.env`, then the default.
- **Missing-sibling guard**: if `siblingRoot` doesn't exist, it prints a message. It then exits `2` when `CI` is set, or warns "SKIPPED" and exits `0` otherwise.
- **`comparisons` / `problems`**: `compareSharedFiles(siblingRoot)` returns one verdict per shared file. `formatSharedFileProblems` turns the non-identical ones into a report. Any problem prints to stderr and exits `1`.
- **`twinProblems`**: `compareAuditTwin` and `formatAuditTwinProblems` compare the audit twin files (`RULES.md`, `check-clean.ts`). Any problem prints to stderr and exits `1`.
- **Success**: logs that all `SHARED_FILES` and the audit twin files are identical to the sibling, labelled with `THIS_REPO`.

## Exit codes
- `0`: the files are identical, or the sibling is absent on a developer machine.
- `1`: the contracts have forked, or a shared file is missing on one side.
- `2`: the sibling checkout is missing under `CI`.

## Relationships
- `./spec-identity`: supplies `compareSharedFiles`, `formatSharedFileProblems`, `SHARED_FILES` and `THIS_REPO`, which do the main comparison.
- `./audit-twin`: supplies `compareAuditTwin` and `formatAuditTwinProblems` for the second comparison.
- `./paired-frontend-path`: supplies `resolveFrontendPath` and `DEFAULT_FRONTEND_PATH` for locating the frontend checkout and for the "clone it beside this repo" hint.

## Notes
- The exit code `2` is kept separate from `1` because a missing sibling is an environment problem, not a contract problem.
- Leniency for a missing sibling applies only outside `CI`. In `CI` it is fatal, because skipping there could hide a real fork.
- The audit twin check runs only if the shared-file check passes. A shared-file fork exits `1` before the twin check runs.
- The logic runs at module load time, so importing the file triggers the check.
- Further background is in `docs/understand/branches-and-forks.md`.
