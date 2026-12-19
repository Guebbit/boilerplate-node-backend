---
source: scripts/mutation/pull-report.ts
generated_at: 2026-12-19T06:06:08.165632+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/pull-report.ts

## Purpose
CLI script behind `npm run mutation:pull`. It downloads the newest GitHub mutation-sweep report artifact and writes the report (`mutation.json`) and page (`index.html`) to the same directory a local run uses. It then folds that report into the mutation baseline file, the same way the sweep does, so the baseline is always derived from the report. Needs the GitHub CLI (`gh`) logged in. Pass `--core` to pull core's sweep (`mutation-report-core`). Run that from a `core` checkout.

## Key elements
- `core` / `ARTIFACT`: `--core` is read from `process.argv`. `ARTIFACT` is the artifact name from `reportArtifact(core)`.
- `REPORT_DIRECTORY`: the directory of `REPORT_PATH` (from `baseline.ts`). Pulled files are copied here.
- `PULLED_FILES`: the report and the page. The artifact's run-page summary file is not copied.
- `listArtifacts()`: runs `gh api repos/{owner}/{repo}/actions/artifacts?name=…&per_page=100` and returns the parsed `artifacts` array.
- `download(runId, directory)`: runs `gh run download <id> --name <artifact> --dir <dir>`.
- `install(artifact)`: downloads into a temp directory, creates `REPORT_DIRECTORY` if needed, copies the two files, always removes the temp directory, then logs the run id and creation time.
- `foldBaseline()`: runs `npx tsx scripts/mutation/check-baseline.ts --merge --merge-dir=<REPORT_DIRECTORY>` with inherited stdio. It returns the exit code, or 2 if the process was killed by a signal.
- `missingMessage(reason, artifacts)`: builds the error text for each `MissingReason`:
  - `none-uploaded`
  - `none-from-main`
  - an expired-artifact case (the fallthrough, which reports the newest `created_at` or `unknown`)
- Top-level promise chain: list artifacts, choose with `newestReport`, install, fold the baseline, then print a reminder to review the baseline's git diff and commit it.

## Relationships
- `baseline.ts`: supplies `REPORT_PATH`, which sets where the report is written.
- `github-artifacts.ts`: supplies `reportArtifact`, `newestReport`, and the `GitHubArtifact` and `MissingReason` types. These handle artifact naming and choosing the newest usable report. This file handles I/O and error messages.
- `tests/unit/scripts/mutation/ci/waves.test.ts`: listed as a graph neighbor. This file shows no direct interaction with it.

## Notes
- The fold uses `--merge`, not `--update`. A file the sweep could not measure keeps its recorded score, and scores are never lowered.
- The fold is delegated to a separate script, `scripts/mutation/check-baseline.ts`, spawned as a subprocess.
- Exit code is 1 on any failure (no artifact, GitHub unreachable, download or copy error). Otherwise it is the fold's exit code. That code is 1 when the sweep measured a file below its baseline.
- The baseline fold runs only after a successful install. A failed fold still prints the review reminder.
- `gh` is invoked via `execFile` with an argument list, so no shell is involved.
- The listing is capped at 100 artifacts (one page). `{owner}/{repo}` is filled in by `gh` from the current checkout's remote.
