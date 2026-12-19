---
source: scripts/mutation/pull-report.ts
source_sha256: 3f8421ae1629c5950723d6083e139a206633dc2f08e9a0c0f2aff720f8b6744a
context_sha256: 4901c1e209daf188d904500922b225cf9689f5bea1157b74b3149187a808c5b5
generated_at: 2026-12-19T04:32:02.166023+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/pull-report.ts

## Purpose
CLI script (`npm run mutation:pull`) that downloads the newest GitHub mutation-testing sweep report from the `main` branch and installs it locally. It then folds the report into the committed mutation baseline, the same way CI does, so the report and the baseline can't disagree. The user reviews the baseline diff and commits it. Requires the GitHub CLI (`gh`) to be logged in.

## Key elements
- `core`: true when `--core` is passed. It selects core's sweep (`mutation-report-core`). Run it from a `core` checkout so the fold updates core's baseline.
- `ARTIFACT`: the artifact name, from `reportArtifact(core)`.
- `REPORT_DIRECTORY`: the directory of `REPORT_PATH`, which is where a local run writes its report. Pulled files go here.
- `PULLED_FILES`: the merged JSON report and `index.html`. The artifact's summary file is ignored.
- `listArtifacts()`: runs `gh api repos/{owner}/{repo}/actions/artifacts?name=…&per_page=100` and returns the parsed `artifacts` array.
- `download(runId, directory)`: runs `gh run download <id> --name <artifact> --dir <dir>`.
- `install(artifact)`: downloads into a temp directory, copies the two files into `REPORT_DIRECTORY`, always removes the temp directory, and logs the run id and creation time.
- `foldBaseline()`: runs `npx tsx` on the baseline check script with `--merge --merge-dir=<REPORT_DIRECTORY>` and inherited stdio. It returns the exit status, or 2 if the status is null.
- `missingMessage(reason, artifacts)`: maps each `MissingReason` to an actionable error message:
  - `none-uploaded`: no sweep has reached its merge job.
  - `none-from-main`: artifacts exist only for other branches, which it lists.
  - Any other reason: every artifact from `main` has expired, and the message gives the newest date.
- The main chain at the bottom runs list, pick, install, fold, then prints a hint to review the baseline's `git diff`.

## Relationships
- `./baseline`: provides `REPORT_PATH`, which determines where pulled files are written.
- `./github-artifacts`: provides `reportArtifact` (artifact name), `newestReport` (picks the artifact or returns `{ missing }`), and the `GitHubArtifact` and `MissingReason` types.
- `tests/unit/scripts/mutation/ci/waves.test.ts`: listed as a graph neighbor. The file content shows no direct interaction with it.

## Notes
- The fold is run as a subprocess, not imported. It uses `--merge`, not `--update`, so a file the sweep couldn't measure keeps its recorded score.
- The process exit code is the fold's exit code. A value of 1 means the sweep measured a file below its baseline.
- Any failure sets exit code 1. This covers no artifact found, `gh` unreachable, and download or copy errors.
- `execFile` is used instead of a shell, so arguments are passed as a list.
- The artifact listing is capped at 100 results, the endpoint's page maximum.
- Top-level code runs on import, because it parses `process.argv` and starts the chain immediately. It is a script, not a library.
