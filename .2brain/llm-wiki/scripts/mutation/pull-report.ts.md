---
source: scripts/mutation/pull-report.ts
source_sha256: 3f8421ae1629c5950723d6083e139a206633dc2f08e9a0c0f2aff720f8b6744a
context_sha256: 4901c1e209daf188d904500922b225cf9689f5bea1157b74b3149187a808c5b5
generated_at: 2026-12-24T23:33:56.488471+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/pull-report.ts

## Purpose
CLI script behind `npm run mutation:pull`. It downloads the newest GitHub mutation-sweep report artifact. It writes the report (`mutation.json`) and page (`index.html`) to the same place a local run writes them. It then folds the report into the mutation baseline file, the way CI does. The report is the single source, so the baseline can't disagree with it. The user reviews the baseline diff and commits it. It needs the GitHub CLI (`gh`) to be logged in.

## Key elements
- `core` — true if `--core` is in `process.argv`. This selects core's sweep, and the script should be run from a `core` checkout.
- `ARTIFACT` — the artifact name for the chosen sweep, from `reportArtifact(core)`.
- `REPORT_DIRECTORY` — `path.dirname(REPORT_PATH)`. This is where pulled files go.
- `PULLED_FILES` — the report and page files (`mutation.json`, `index.html`). The artifact's summary file is not copied; it is for the run page only.
- `listArtifacts()` — runs `gh api repos/{owner}/{repo}/actions/artifacts?name=…&per_page=100` and returns the parsed `artifacts` array.
- `download(runId, directory)` — runs `gh run download <id> --name <artifact> --dir <dir>`.
- `install(artifact)` — downloads into a temp dir, creates `REPORT_DIRECTORY`, copies the two files, always removes the temp dir, and logs the run id and creation date.
- `foldBaseline()` — spawns the baseline check script with `--merge` and `--merge-dir=<REPORT_DIRECTORY>` using inherited stdio. It returns the exit status, or 2 if the status is null (killed by a signal).
- `missingMessage(reason, artifacts)` — builds an error message for each `MissingReason`:
  - `none-uploaded`
  - `none-from-main`
  - the expired case, which is the fall-through
- The top-level promise chain does the following:
  1. List artifacts.
  2. Pick one with `newestReport`.
  3. Install it.
  4. Fold the baseline into `process.exitCode`.
  5. Print a review hint.
  
  Any error is logged with the `[mutation-pull]` prefix and sets exit code 1.

## Relationships
- `./baseline` — provides `REPORT_PATH`, which fixes where the report and page are written.
- `./github-artifacts` — provides `reportArtifact` (artifact name), `newestReport` (selection, which can return `{ missing }`), and the `GitHubArtifact` and `MissingReason` types.
- `tests/unit/scripts/mutation/ci/waves.test.ts` — listed as a graph neighbor. This file doesn't reference it directly.

## Notes
- `gh` is called through `execFile` with an argument list, so no shell is involved.
- The fold uses `--merge`, not `--update`. A file the sweep couldn't measure keeps its recorded score.
- The `foldBaseline` doc says it returns 1 when the sweep measured a file below its baseline.
- The script runs at import time, since the chain is at module top level. It is an entry point, not a library.
- The `foldBaseline` result is assigned to `process.exitCode` even when it is non-zero, and the review hint is still printed.
- Only artifacts from `main` are considered, based on the `none-from-main` and expired messages. The selection logic lives in `github-artifacts.ts`.
