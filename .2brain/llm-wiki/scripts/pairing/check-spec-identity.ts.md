---
source: scripts/pairing/check-spec-identity.ts
source_sha256: 65b4102f2408021d31c27cf41076546a4e16fddcd3ff00560a120f26b7bb02b7
context_sha256: b4313083eeb3c9e90d5136c23d13ae978fc71aa61d6bc3d8f40137d3d4e3108f
generated_at: 2026-12-19T04:32:19.211249+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/pairing/check-spec-identity.ts

## Purpose
CLI entry point for the cross-repo contract check (`npm run check:pairing`). It verifies that files shared between this repo and its paired frontend checkout are identical, and fails if they have forked. It runs in `ci.yml` (which checks out the sibling and passes `FRONTEND_PATH`) and in `npm run complete`. The frontend runs the mirror-image check against `BACKEND_PATH`.

## Key elements
- **`siblingRoot`**: the frontend checkout path, from `resolveFrontendPath()`. That resolves the shell's `FRONTEND_PATH`, then `.env`'s, then a default.
- **Missing-sibling guard**: if `siblingRoot` doesn't exist, the script prints a message with clone instructions. Under `CI` it exits 2. Otherwise it warns "SKIPPED" and exits 0.
- **`comparisons` / `problems`**: `compareSharedFiles(siblingRoot)` gives a verdict per shared file. `formatSharedFileProblems` turns the non-identical ones into a report. Any report text means exit 1.
- **`twinProblems`**: `compareAuditTwin` and `formatAuditTwinProblems` run the same kind of check on the audit twin files (`RULES.md`, `check-clean.ts`). Drift means exit 1.
- **Success output**: logs the count of shared files, the sibling path and `THIS_REPO`, then exits 0 by falling through.

## Relationships
- `spec-identity.ts`: supplies `SHARED_FILES`, `THIS_REPO`, `compareSharedFiles` and `formatSharedFileProblems`.
- `audit-twin.ts`: supplies `compareAuditTwin` and `formatAuditTwinProblems`.
- `paired-frontend-path.ts`: supplies `resolveFrontendPath` and `DEFAULT_FRONTEND_PATH`.

## Notes
- The exit codes are the interface:
  - `0`: identical, or the sibling is absent on a developer machine.
  - `1`: the contracts forked, or a shared file is missing on one side.
  - `2`: the sibling is missing under `CI`.
- Exit `2` is kept separate from `1` because it signals an environment problem, not a contract problem. It is fatal under `CI` because leniency there could hide a real fork.
- The audit twin check runs only if the shared-file check passes. If shared files have drifted, the script exits 1 before reaching the twin comparison.
- All logic runs at module top level with no exported functions.
- Docs: `docs/understand/branches-and-forks.md`.
