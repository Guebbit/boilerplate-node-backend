---
source: scripts/pairing/check-spec-identity.ts
source_sha256: eccf56731d89891a6b41867cc069d3fb5a98c537affdc088a5f89a538bfe9875
context_sha256: b4313083eeb3c9e90d5136c23d13ae978fc71aa61d6bc3d8f40137d3d4e3108f
generated_at: 2026-12-14T07:22:39.260702+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/pairing/check-spec-identity.ts

## Purpose
CLI entry point for the cross-repo contract check (`npm run check`). It compares the files this repo shares with its paired frontend checkout and fails if they have drifted. It runs in `ci.yml` (which checks the sibling out and passes `FRONTEND_PATH`) and in `npm run complete`. The frontend runs the mirror image against `BACKEND_PATH`.

## Key elements
- **`siblingRoot`**: the frontend checkout path, from `resolveFrontendPath()` (the shell's `FRONTEND_PATH`, then `.env`, then the default).
- **Missing-sibling guard**: if `siblingRoot` doesn't exist, the script prints a message with clone/config instructions. It exits `2` when `CI` is set and exits `0` with a "SKIPPED" warning otherwise.
- **`comparisons` / `problems`**: `compareSharedFiles(siblingRoot)` yields one verdict per shared file. `formatSharedFileProblems` turns the non-identical ones into a report. A non-empty report exits `1`.
- **`twinProblems`**: runs `compareAuditTwin` and `formatAuditTwinProblems` for the audit twin files (`RULES.md`, `check-clean.ts`). Any problem exits `1`.
- **Success line**: logs the number of shared files and the audit twin files as identical to the sibling, labelled with `THIS_REPO`.

## Relationships
- **`./spec-identity`** supplies `compareSharedFiles`, `formatSharedFileProblems`, `SHARED_FILES` and `THIS_REPO`. It holds the shared-file comparison logic.
- **`./audit-twin`** supplies `compareAuditTwin` and `formatAuditTwinProblems`, used for the second comparison pass.
- **`./paired-frontend-path`** supplies `resolveFrontendPath` and `DEFAULT_FRONTEND_PATH`, used to locate the sibling checkout and to word the clone hint.

## Notes
- The exit codes are the interface:
  - `0`: identical, or the sibling is absent on a developer machine.
  - `1`: the contracts have forked, or a shared file is missing on one side.
  - `2`: the sibling is missing under `CI`.
- Exit `2` is kept separate from `1` because it signals an environment or workflow misconfiguration, not a contract fork. A missing sibling is lenient locally and fatal in CI, so leniency can't hide a real fork.
- The checks run in sequence and the script exits at the first failure. If the shared files drift, the audit twin comparison never runs.
- It runs as a top-level script (`#!/usr/bin/env tsx`) with side effects on import and exports nothing.
- Further background is in `docs/understand/branches-and-forks.md`.
