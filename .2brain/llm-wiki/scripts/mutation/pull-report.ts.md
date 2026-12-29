---
source: scripts/mutation/pull-report.ts
source_sha256: 92ce7e04e2734c345c66ba8fbe7004f9c9997f395e4bbdc9cb9be047b154a879
context_sha256: 4901c1e209daf188d904500922b225cf9689f5bea1157b74b3149187a808c5b5
generated_at: 2026-12-29T05:08:28.114384+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/pull-report.ts

## Purpose
CLI script (`npm run mutation:pull`) that downloads the newest GitHub mutation-sweep report to the local machine. It writes `mutation.json` and `index.html` where a local mutation run would, then folds `mutation-baseline.json` from that report. The baseline is derived from the report the same way CI derives it, so the two can't disagree. Afterwards, review the baseline diff and commit it. It needs the GitHub CLI (`gh`), logged in.

## Key elements
- `core` — true when `--core` is in `process.argv`. It selects core's sweep and should be run from a `core` checkout, so the fold lands in core's baseline.
- `ARTIFACT` — the artifact name, from `reportArtifact(core)`.
- `REPORT_DIRECTORY` — `path.dirname(REPORT_PATH)`, the same place local runs write.
- `PULLED_FILES` — `mutation.json` and `index.html`. The artifact's `summary.md` is not copied.
- `listArtifacts()` — runs `gh api repos/{owner}/{repo}/actions/artifacts?name=…&per_page=100` and returns the parsed `artifacts` array.
- `download(runId, directory)` — runs `gh run download <id> --name <artifact> --dir <dir>`.
- `install(artifact)` — downloads into a temp dir, creates `REPORT_DIRECTORY`, copies the two files out, always removes the temp dir, then logs the run id and creation time.
- `foldBaseline()` — runs `npx tsx scripts/mutation/check-baseline.ts --merge --merge-dir=<REPORT_DIRECTORY>` with inherited stdio. It returns the exit code, or 2 if the process was killed by a signal.
- `missingMessage(reason, artifacts)` — builds the error text for each `MissingReason`: `none-uploaded`, `none-from-main`, or expired artifacts.
- The top-level promise chain does the work: list, `newestReport`, `install`, then `foldBaseline`. It sets `process.exitCode`, prints a hint to review `git diff mutation-baseline.json`, and handles errors.

## Relationships
- `./baseline` — provides `REPORT_PATH`, which fixes where the report is installed.
- `./github-artifacts` — provides `reportArtifact`, `newestReport`, and the `GitHubArtifact` and `MissingReason` types. It decides which artifact is the newest valid one and why none might qualify. This file handles the `gh` I/O and messaging.
- `tests/unit/scripts/mutation/ci/waves.test.ts` — listed as a graph neighbor. This file doesn't reference it directly.
- `check-baseline.ts` — run as a subprocess for the `--merge` fold. It isn't a graph neighbor but is a runtime dependency.

## Notes
- All `gh` calls use `execFile` with an argument list, never a shell.
- `--merge` is used rather than `--update`, so a file the sweep couldn't measure keeps its recorded score. The merge never lowers a score.
- The ratchet's exit code is passed through. It is 1 when the sweep measured a file below its baseline.
- Errors, including no artifact or GitHub being unreachable, print `[mutation-pull] <message>` and exit 1.
- "Newest" means from this repository's own `main`. A fork's `main` doesn't count.
- The listing is capped at 100 artifacts, the endpoint's page maximum.
- Running the script has side effects. It overwrites the local report and page and modifies `mutation-baseline.json`.
