---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: scripts/mutation/
files: 14
updated: 2026-12-29T05:30:55.103928+00:00
---

# scripts/mutation/

## Purpose

This module runs mutation testing (Stryker) and enforces a per-file mutation-score ratchet. Stryker's thresholds are global, so a strong file can hide a weak one. The scripts here compare each file's score with a committed baseline and flag regressions. They also split the mutation scope into shards, so long runs can be resumed locally or spread across GitHub Actions jobs.

## Key parts

- **Ratchet**
  - `baseline.ts` reads Stryker's JSON report, scores each file, and compares the scores with the committed per-file baseline. Regressions fail. Improvements raise the baseline, and new files are recorded at whatever they first score, including `0`. Nothing lowers a baseline automatically.
  - `check-baseline.ts` is the CLI over `baseline.ts`. It checks the last report without running Stryker.
- **Scope and sharding**
  - `mutate-scope.ts` reads the `mutate` globs from `stryker.json` at call time, so there is no hand-kept module list. It also supplies per-file line counts and a helper for intersecting a diff with the scope.
  - `sharding.ts` balances shards by source line count for the local sweep.
  - `local-policy.ts` is the pure rule for which shards to run, based on which already have reports.
- **Local entry points**
  - `stryker-run.ts` is the shared core that runs one Stryker invocation. It sets concurrency and a per-worker heap cap, sweeps scratch directories, and aborts on an OOM loop.
  - `run-diff.ts` (`npm run mutation`) mutates only the files changed on the branch, then grades them with the ratchet. It never records a baseline.
  - `run-shards.ts` (`npm run mutation:full`) runs the whole scope shard by shard. It keeps each shard's report, resumes after an interruption, and updates the baseline only once every shard has a report.
- **GitHub sweep**
  - `ci/cli.ts` is the entry point for the `mutation.yml` and `mutation-wave.yml` steps. It handles argument parsing, file I/O and `$GITHUB_OUTPUT`.
  - `ci/waves.ts` is the pure planner. A shard that times out comes back as smaller pieces in the next wave.
  - `ci/slice-ignorer.ts` is a Stryker ignorer plugin that restricts a run to a line slice of a file. A node that crosses a slice edge is tested by both neighbouring slices.
  - `ci/merge.ts` merges shard reports into one HTML page, one JSON report and one summary. `overlayReport` lays a partial local run over a whole report.
- **Pulling CI results**
  - `github-artifacts.ts` is the pure logic that picks which `mutation-report` artifact to download.
  - `pull-report.ts` (`npm run mutation:pull`) downloads the newest sweep report with `gh`, writes `mutation.json` and `index.html`, and derives `mutation-baseline.json` from them.

## How it connects

The wiki lists this module as connected to the repository root, `scripts/`, `scripts/contracts/`, `scripts/testing/` and `src/infrastructure/persistence/`. The provided material describes only some of these links.

- The root holds `stryker.json`, which `mutate-scope.ts` reads. It also holds the `npm run mutation*` scripts and the committed baseline file (located by `BASELINE_PATH` in `baseline.ts`), and the `mutation.yml` and `mutation-wave.yml` workflows call `ci/cli.ts`.
- The documentation does not describe how it uses `scripts/contracts/`, `scripts/testing/` or `src/infrastructure/persistence/`. The mutation scope and the tests those modules hold may be what ties them to this module, but that is not confirmed.

## Where to start

- `baseline.ts` defines the ratchet rule that everything else feeds or enforces.
- `stryker-run.ts` is the shared runner behind both local entry points. Read `run-diff.ts` or `run-shards.ts` next to see how it is used.

## Connected modules
```mermaid
flowchart LR
    m_scripts_mutation["scripts/mutation/"]
    m_scripts["scripts/<br/>22 files"]
    m_scripts_contracts["scripts/contracts/<br/>47 files"]
    m_scripts_testing["scripts/testing/<br/>10 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_scripts_mutation --- m_scripts
    m_scripts_mutation --- m_scripts_contracts
    m_scripts_mutation --- m_scripts_testing
    m_scripts_mutation --- m_src_infrastructure_persistence
    style m_scripts_mutation stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_testing|scripts/testing/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]]

## Files
- `scripts/mutation/baseline.ts` — Implements the per-file mutation-score ratchet. Stryker's thresholds are global, so a strong file can hide a weak one. This module reads Stryker's JSON report, computes a score per file, and compares each score with the committed per-file baseline. A file that drops below its baseline is a regression. An improved file raises its baseline. A new file is recorded at whatever it first measures, including `0`. Nothing here lowers a baseline automatically.
- `scripts/mutation/check-baseline.ts` — A CLI script that implements a per-file mutation-testing "ratchet". It compares the per-file mutation scores from the last Stryker run (the report written by the `json` reporter) against the recorded baseline (located by `BASELINE_PATH` in `scripts/mutation/baseline.ts`), failing if any file regressed. It does not run Stryker itself, so the check is cheap and can be split across CI steps.
- `scripts/mutation/ci/cli.ts` — The command-line entry point for the GitHub mutation-testing sweep. Each step in `mutation.yml` and `mutation-wave.yml` calls one subcommand. The planning and merging logic lives in the pure modules beside it (`waves.ts`, `merge.ts`), and this file handles argument parsing, file I/O and `$GITHUB_OUTPUT` output. It is CI-only. `npm run mutation:full` uses its own `stryker.json` run.
- `scripts/mutation/ci/merge.ts` — Folds the Stryker reports from every shard of a GitHub mutation sweep into one report: one HTML page, one merged JSON report for the ratchet, and one run-page summary. It also lays a local partial run over a whole report (`overlayReport`), so the single report on disk stays whole after a diff run.
- `scripts/mutation/ci/slice-ignorer.ts` — A Stryker ignorer plugin that narrows a mutation run to a line slice of one file. The GitHub sweep uses it to split a file that is too slow for a single 6-hour job across several jobs without losing or changing any mutant. Stryker's `--mutate file:10-50` only mutates nodes wholly inside the range, so a node that crosses a slice edge (a function body, a schema object) would be mutated by no slice. This ignorer instead skips every subtree that does not touch the slice, so a node crossing an edge is tested by both neighbouring slices.
- `scripts/mutation/ci/waves.ts` — The pure planner for the GitHub mutation-testing sweep. It decides what each wave's matrix runs and what a failed shard becomes next. Per-line cost varies about 10× between files and can't be predicted cheaply, so the plan is allowed to be wrong. A shard that runs out of time comes back as smaller pieces in the next wave. The CLI (`cli.ts`) does all reading and writing; this module only computes.
- `scripts/mutation/github-artifacts.ts` — Pure selection logic for `npm run mutation:pull`: it decides which `mutation-report` artifact to download from the list of GitHub Actions artifacts. It makes no network calls and writes no files. `pull-report.ts` does both.
- `scripts/mutation/local-policy.ts` — Decides which mutation-testing shards a local sweep runs, based on which shards already have reports from earlier evenings. It is the pure, testable half of `run-shards.ts`, so the resumability rule lives outside the CLI. There is no "run everything in one go" mode. The full scope is always sharded (`npm run mutation:full`).
- `scripts/mutation/mutate-scope.ts` — Defines the Stryker mutation-testing scope by reading the `mutate` globs from `stryker.json` at call time, instead of keeping a hand-maintained module list. A hand-copied list drifts when modules are added, which is how several modules once went unmeasured. The file also supplies the per-file line counts used to size shards, and a pure helper for intersecting a diff with the scope.
- `scripts/mutation/pull-report.ts` — CLI script (`npm run mutation:pull`) that downloads the newest GitHub mutation-sweep report to the local machine. It writes `mutation.json` and `index.html` where a local mutation run would, then folds `mutation-baseline.json` from that report. The baseline is derived from the report the same way CI derives it, so the two can't disagree. Afterwards, review the baseline diff and commit it. It needs the GitHub CLI (`gh`), logged in.
- `scripts/mutation/run-diff.ts` — Entry point for `npm run mutation`: runs Stryker mutation testing only on the mutable source files changed on the current branch (whole files, not lines) relative to a base ref, then grades the result with the per-file baseline ratchet. It never records a baseline (`--update` is not forwarded), so a partial run can't erase the stored one.
- `scripts/mutation/run-shards.ts` — CLI entry point for `npm run mutation:full`. It runs the whole Stryker mutate scope on one machine as a series of shards, one at a time. Each shard's report is kept on disk. Stryker writes no report when killed mid-run, so one long unsharded pass would bank nothing if interrupted. With shards, a stopped sweep keeps the finished shards and resumes at the next one. The baseline is updated only once every shard has a report.
- `scripts/mutation/sharding.ts` — Builds the shards for the local full mutation sweep (`npm run mutation:full`) by balancing source line counts instead of using a hand-maintained module list. Because shards are built from line counts over a file list supplied by the caller, new modules are picked up automatically, which avoids the drift that left several modules unmeasured. A separate, smaller shard plan exists for the GitHub sweep.
- `scripts/mutation/stryker-run.ts` — Runs a single Stryker invocation sized for the current machine. It is the shared core of both mutation entry points (`run-diff`, `run-shards`), so that every run gets the same concurrency, per-worker heap cap, scratch-directory sweep and OOM-loop abort. Calling `npx stryker` directly would skip the heap cap.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
