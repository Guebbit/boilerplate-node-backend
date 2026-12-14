---
source: scripts/mutation/pull-report.ts
source_sha256: 22795b57cd785661be7944e74696bcb168627a7d1d5279f76b88f4ee01c67ad8
context_sha256: 4901c1e209daf188d904500922b225cf9689f5bea1157b74b3149187a808c5b5
generated_at: 2026-12-14T07:21:45.650838+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/pull-report.ts

## Purpose
Backs `npm run mutation:pull`. It downloads the newest merged mutation-testing report from the GitHub sweep and writes the report JSON and `index.html` where a local run would write them. It then folds the mutation baseline from that report, the same way the sweep does, so the report and baseline cannot disagree. Requires the GitHub CLI, logged in with `gh auth login`. The script runs on import and exports nothing.

## Key elements
- `run`: `promisify(execFile)`. Arguments are passed as a list, never through a shell.
- `REPORT_DIRECTORY`: the directory of `REPORT_PATH` (from `baseline.ts`). Pulled files go here.
- `PULLED_FILES`: the report JSON and `index.html`. The artifact's summary file is deliberately skipped (it is for the run page only).
- `listArtifacts()`: calls `gh api repos/{owner}/{repo}/actions/artifacts?name=<REPORT_ARTIFACT>&per_page=100` and returns the parsed `artifacts` array.
- `download(runId, directory)`: runs `gh run download <id> --name <REPORT_ARTIFACT> --dir <directory>`.
- `install(artifact)`: downloads into a temp dir, creates `REPORT_DIRECTORY`, copies the two files, always removes the temp dir, then logs the source run and its `created_at`.
- `foldBaseline()`: spawns the repository's baseline check script with `--merge` and `--merge-dir=<REPORT_DIRECTORY>` and inherited stdio. It returns the exit status, or 2 if the status is null.
- `missingMessage(reason, artifacts)`: builds an actionable error for each `MissingReason`:
  - `none-uploaded`
  - `none-from-main`: lists the other branches that have artifacts.
  - the expired case: reports the newest `created_at`.
- Top-level chain: list, then `newestReport`, then `install`, then `foldBaseline`. It sets `process.exitCode` and prints a reminder to review the baseline's git diff and commit.

## Relationships
- `baseline.ts`: provides `REPORT_PATH`, which determines where the pulled files are written.
- `github-artifacts.ts`: provides `REPORT_ARTIFACT`, the `newestReport` selector, and the `GitHubArtifact` and `MissingReason` types. This file only does the `gh` I/O and message formatting. The choice of artifact lives there.
- `tests/unit/scripts/mutation/ci/waves.test.ts`: no direct interaction is visible in this file.

## Notes
- The merge uses `--merge`, not `--update`. A file the sweep could not measure keeps its recorded score, and scores are never lowered.
- Exit code is 1 when no report is found or GitHub is unreachable. Otherwise it is the ratchet's exit code, and 1 there means the sweep measured a file below its baseline.
- The baseline fold still runs, and the review reminder still prints, when the ratchet fails.
- The listing is capped at 100 artifacts, a single page with no pagination.
- Nothing is committed. The baseline diff has to be reviewed and committed by hand.
- The file's header comment points to the mutation-testing docs, section "the-github-sweep".
