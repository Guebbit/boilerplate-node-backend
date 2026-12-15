---
source: scripts/pairing/check-spec-identity.ts
source_sha256: eccf56731d89891a6b41867cc069d3fb5a98c537affdc088a5f89a538bfe9875
context_sha256: b4313083eeb3c9e90d5136c23d13ae978fc71aa61d6bc3d8f40137d3d4e3108f
generated_at: 2026-12-14T10:12:06.645537+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/pairing/check-spec-identity.ts

## Purpose
CLI entry point for the cross-repo contract check (`npm run check`). It compares the shared contract files and the audit twin files in this repo against the paired frontend checkout and fails if they have drifted. It runs in `ci.yml`, which checks the sibling out first and passes `FRONTEND_PATH`, and in `npm run complete`. The frontend runs the mirror image against `BACKEND_PATH`.

## Key elements
- **`siblingRoot`**: the frontend checkout path, from `resolveFrontendPath()` (shell `FRONTEND_PATH`, `.env`, or the default).
- **Missing-sibling guard**: if `siblingRoot` doesn't exist, the script prints a message with clone/config instructions. It exits `2` when `CI` is set, and otherwise warns that the check was skipped and exits `0`.
- **`comparisons` / `problems`**: `compareSharedFiles(siblingRoot)` gives a verdict per shared file. `formatSharedFileProblems` turns the non-identical ones into a report. Any problem prints to stderr and exits `1`.
- **`twinProblems`**: the same flow for the audit twin files (`RULES.md`, `check-clean.ts`), using `compareAuditTwin` and `formatAuditTwinProblems`. Any problem exits `1`.
- **Success path**: logs that the shared files and audit twin files are identical to the sibling, and exits `0` with no explicit call.

## Relationships
- `./spec-identity`: supplies `compareSharedFiles`, `formatSharedFileProblems`, `SHARED_FILES` (listed and counted in messages), and `THIS_REPO` (named in the success line).
- `./audit-twin`: supplies `compareAuditTwin` and `formatAuditTwinProblems`. This check runs only after the shared-file comparison passes.
- `./paired-frontend-path`: supplies `resolveFrontendPath` and `DEFAULT_FRONTEND_PATH`, which locate the sibling checkout and appear in the clone hint.

## Notes
- Exit codes are the interface:
  - `0`: identical, or the sibling is absent on a developer machine.
  - `1`: the contracts forked, or a shared file is missing on one side.
  - `2`: the sibling is missing under `CI`, which indicates an environment problem rather than a contract problem.
- Leniency for a missing sibling applies only outside CI. Under CI, leniency could hide a real fork.
- Everything runs at module top level with `process.exit`, so nothing is exported.
- The audit twin check is skipped if the shared-file check already failed, so the two reports never appear in the same run.
- Documented in `docs/understand/branches-and-forks.md`.
