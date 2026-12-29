---
source: scripts/mutation/pull-report.ts
source_sha256: 92ce7e04e2734c345c66ba8fbe7004f9c9997f395e4bbdc9cb9be047b154a879
context_sha256: 4901c1e209daf188d904500922b225cf9689f5bea1157b74b3149187a808c5b5
generated_at: 2026-12-29T05:54:52.462816+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/pull-report.ts

## Purpose
CLI script (`npm run mutation:pull`) that downloads the newest GitHub mutation-testing sweep's report and installs it locally. It writes `mutation.json` and `index.html` to the same place a local run writes them. It then folds the report into `mutation-baseline.json`, the same way CI's merge job does. That way the baseline is always derived from the report. The user reviews the baseline diff and commits it. It requires the GitHub CLI (`gh`), logged in.

## Key elements
- `core` — true when `--core` is passed. It selects core's sweep and should be run from a `core` checkout.
- `ARTIFACT` — the artifact name, from `reportArtifact(core)`. For core it is `mutation-report-core`.
- `REPORT_DIRECTORY` — `path.dirname(REPORT_PATH)`, the install destination.
- `PULLED_FILES` — `mutation.json` and `index.html`. The artifact's `summary.md` is not copied.
- `listArtifacts()` — runs `gh api repos/{owner}/{repo}/actions/artifacts?name=…&per_page=100` and returns the parsed `artifacts` array.
- `download(runId, directory)` — runs `gh run download <id> --name <artifact> --dir <dir>`.
- `install(artifact)` — downloads into a temp directory, creates `REPORT_DIRECTORY` and copies the two files in. It always removes the temp directory, then logs the run id and creation time.
- `foldBaseline()` — runs `npx tsx scripts/mutation/check-baseline.ts --merge --merge-dir=<REPORT_DIRECTORY>` with inherited stdio. It returns the exit status, or 2 if the status is null (killed by a signal).
- `missingMessage(reason, artifacts)` — builds an actionable error message for each `MissingReason`: `none-uploaded`, `none-from-main`, and the expired case (the fallthrough).
- The top-level promise chain does the following:
  - It lists artifacts and picks one with `newestReport`.
  - It throws the `missingMessage` text if nothing qualifies.
  - It installs the artifact and sets `process.exitCode` to the fold's result.
  - It prints a reminder to review `git diff mutation-baseline.json`.
  - Any error is logged and sets exit code 1.

## Relationships
- `baseline.ts` — supplies `REPORT_PATH`, which fixes where the pulled files land.
- `github-artifacts.ts` — supplies `reportArtifact`, `newestReport`, and the `GitHubArtifact` and `MissingReason` types. These decide which artifact is the right one and why none might be.
- `check-baseline.ts` — not a listed neighbor, but it is spawned as a subprocess to do the `--merge` fold.
- `tests/unit/scripts/mutation/ci/waves.test.ts` — a listed neighbor. This file does not import it or reference it directly.

## Notes
- The fold uses `--merge`, not `--update`. A file the sweep could not measure keeps its recorded score. The fold's exit code is 1 when the sweep measured a file below its baseline.
- `gh` is called through `execFile` with an argument list, never through a shell.
- Only artifacts from this repository's own `main` count. A fork's `main` does not.
- The script runs on import, since it has no exported API and executes top-level code.
- The listing is capped at 100 artifacts, the endpoint's page maximum.
