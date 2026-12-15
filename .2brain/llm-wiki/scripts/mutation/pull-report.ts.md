---
source: scripts/mutation/pull-report.ts
generated_at: 2026-12-14T10:10:50.570469+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/pull-report.ts

## Purpose
CLI script behind `npm run mutation:pull`. It downloads the newest mutation-testing report from GitHub's sweep run, writes the report (`mutation.json`) and page (`index.html`) where a local run would write them, and then refolds the mutation baseline from that report. The baseline is derived from the report, as in CI, so the two can't disagree. Requires the GitHub CLI (`gh auth login`).

## Key elements
- `run`: promisified `execFile`. Arguments are passed as a list, never through a shell.
- `REPORT_DIRECTORY`: the directory of `REPORT_PATH`. Pulled files go here.
- `PULLED_FILES`: the report (`mutation.json`) and `index.html`. The artifact's summary file is ignored.
- `listArtifacts()`: runs `gh api repos/{owner}/{repo}/actions/artifacts?name=…&per_page=100` and returns the parsed `artifacts` array.
- `download(runId, directory)`: runs `gh run download <id> --name <artifact> --dir <dir>`.
- `install(artifact)`: downloads into a temp dir, creates `REPORT_DIRECTORY`, copies the two files out, and removes the temp dir in `finally`. Then logs which run and timestamp it pulled from.
- `foldBaseline()`: runs `npx tsx scripts/mutation/check-baseline.ts --merge --merge-dir=<REPORT_DIRECTORY>` with inherited stdio. It returns the exit code, or 2 if the status is null.
- `missingMessage(reason, artifacts)`: builds an error message for each `MissingReason`: `none-uploaded`, `none-from-main`, or expired.
- Top-level promise chain: list, then `newestReport`, then `install`, then `foldBaseline`. It sets `process.exitCode` and prints a reminder to review the baseline's git diff and commit it.

## Relationships
- `./baseline`: supplies `REPORT_PATH`, which determines where the files are written.
- `./github-artifacts`: supplies the `GitHubArtifact` and `MissingReason` types, the `REPORT_ARTIFACT` name, and `newestReport()`, which picks the artifact or reports why none qualifies.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a graph neighbor, but this file doesn't visibly interact with it.

## Notes
- The fold runs a separate script as a subprocess (not imported) with `--merge`, not `--update`. A file the sweep couldn't measure keeps its recorded score.
- The exit code is 1 if the ratchet finds a file measured below its baseline. It is also 1 on any failure: no artifact, GitHub unreachable, or a download or copy error.
- `{owner}/{repo}` is filled in by `gh` from the current checkout's remote.
- The listing is capped at 100 artifacts (the endpoint's page maximum).
- The script doesn't commit anything. Reviewing and committing the baseline diff is left to the user.
- The script runs on import, with no exported API.
