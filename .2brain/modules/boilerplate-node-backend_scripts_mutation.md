---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: scripts/mutation/
files: 14
updated: 2026-12-24T23:47:40.531043+00:00
---

# scripts/mutation/

## Purpose

`scripts/mutation/` is the tooling around Stryker mutation testing. It decides what to mutate, runs Stryker in a way that fits the machine, and grades the results with a per-file ratchet. Stryker's thresholds are global, so a strong file can hide a weak one. The ratchet compares each file's score with a committed baseline instead. It supports three workflows: a quick diff run on the current branch, a resumable sharded local sweep, and a GitHub CI sweep whose report can be pulled back locally.

## Key parts

- **Ratchet** (`baseline.ts`, `check-baseline.ts`)
  - `baseline.ts` reads Stryker's JSON report and computes a score per file. It compares each score with the committed baseline. A drop is a regression, an improvement raises the baseline, and a new file is recorded at whatever it first measures. Nothing lowers a baseline automatically.
  - `check-baseline.ts` is the CLI wrapper. It checks the last report without running Stryker.
- **Scope and sharding** (`mutate-scope.ts`, `sharding.ts`, `local-policy.ts`)
  - `mutate-scope.ts` reads the `mutate` globs from `stryker.json` at call time, so there is no hand-kept module list. It also supplies per-file line counts and a helper for intersecting a diff with the scope.
  - `sharding.ts` balances shards by line count.
  - `local-policy.ts` is the pure rule for which shards still need to run, based on reports from earlier runs.
- **Local entry points** (`run-diff.ts`, `run-shards.ts`, `stryker-run.ts`)
  - `run-diff.ts` backs `npm run mutation`. It mutates only the files changed against a base ref, then grades them. It never records a baseline.
  - `run-shards.ts` backs `npm run mutation:full`. It runs the shards one at a time, keeps each shard's report, resumes after an interruption, and updates the baseline only once every shard has a report.
  - `stryker-run.ts` is the shared core of both. It applies the same concurrency, per-worker heap cap, scratch-directory sweep and OOM-loop abort.
- **GitHub sweep** (`ci/`)
  - `cli.ts` is the entry point. Each step in `mutation.yml` and `mutation-wave.yml` calls one subcommand, and the file only handles argument parsing, I/O and printing.
  - `waves.ts` is the pure planner. A shard that times out comes back as smaller pieces in the next wave.
  - `merge.ts` folds shard reports into one HTML page, one JSON report and one run summary. `overlayReport` lays a partial local run over a whole report.
  - `slice-ignorer.ts` is a Stryker ignorer plugin that restricts a run to a line slice of a file. A node that crosses a slice edge is tested by both neighbouring slices, so no mutant is lost.
- **Pulling CI results** (`github-artifacts.ts`, `pull-report.ts`)
  - `github-artifacts.ts` is the pure logic that picks the newest non-expired `mutation-report` artifact from a scheduled sweep on `main`.
  - `pull-report.ts` backs `npm run mutation:pull`. It downloads that artifact with `gh`, installs it locally and folds it into the committed baseline the way CI does. You review and commit the baseline diff.

## How it connects

- **Repository root:** the scripts read the `mutate` globs from the root `stryker.json`. They are driven by npm scripts (`mutation`, `mutation:full`, `mutation:pull`) and by the `mutation.yml` and `mutation-wave.yml` workflows. The committed baseline is located by `BASELINE_PATH` in `baseline.ts`.
- **`scripts/`:** this module is one of the tooling modules under `scripts/`.
- **`scripts/contracts/`:** the supplied evidence doesn't show how this module relates to `scripts/contracts/`, so no relationship is described here.

## Where to start

- `baseline.ts`: the ratchet rules that every workflow ends in.
- `stryker-run.ts`: how a Stryker run is invoked, shared by `run-diff.ts` and `run-shards.ts`. Read `ci/cli.ts` next if you are working on the GitHub sweep.

## Connected modules
```mermaid
flowchart LR
    m_scripts_mutation["scripts/mutation/"]
    m_scripts["scripts/<br/>50 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_mutation --- m_scripts
    m_scripts_mutation --- m_scripts_contracts
    style m_scripts_mutation stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]]

## Files
- `scripts/mutation/baseline.ts` — Implements the per-file mutation-score ratchet. Stryker's thresholds are global, so a strong file can hide a weak one. This module reads Stryker's JSON report, computes a score per file, and compares each score with the committed per-file baseline. A file that drops below its baseline is a regression. An improved file raises its baseline. A new file is recorded at whatever it first measures, including `0`. Nothing here lowers a baseline automatically.
- `scripts/mutation/check-baseline.ts` — A CLI script that implements a per-file mutation-testing "ratchet". It compares the per-file mutation scores from the last Stryker run (the report written by the `json` reporter) against the recorded baseline (located by `BASELINE_PATH` in `scripts/mutation/baseline.ts`), failing if any file regressed. It does not run Stryker itself, so the check is cheap and can be split across CI steps.
- `scripts/mutation/ci/cli.ts` — The command-line entry point for the GitHub mutation-testing sweep. Each step in `mutation.yml` and `mutation-wave.yml` calls one subcommand. The planning and merging logic lives in the pure modules beside this file (`waves.ts`, `merge.ts`). This file only does argument parsing, file I/O and printing. It is CI-only: `npm run mutation:full` does not use it and keeps its own `stryker.json` run.
- `scripts/mutation/ci/merge.ts` — Folds the Stryker reports from every shard of a GitHub mutation sweep into one report: one HTML page, one merged JSON report for the ratchet, and one run-page summary. It also lays a local partial run over a whole report (`overlayReport`), so the single report on disk stays whole after a diff run.
- `scripts/mutation/ci/slice-ignorer.ts` — A Stryker ignorer plugin that narrows a mutation run to a line slice of one file. The GitHub sweep uses it to split a file that is too slow for a single 6-hour job across several jobs without losing or changing any mutant. Stryker's `--mutate file:10-50` only mutates nodes wholly inside the range, so a node that crosses a slice edge (a function body, a schema object) would be mutated by no slice. This ignorer instead skips every subtree that does not touch the slice, so a node crossing an edge is tested by both neighbouring slices.
- `scripts/mutation/ci/waves.ts` — The pure planner for the GitHub mutation-testing sweep. It decides what each wave's matrix runs and what a failed shard becomes next. Per-line cost varies about 10× between files and can't be predicted cheaply, so the plan is allowed to be wrong. A shard that runs out of time comes back as smaller pieces in the next wave. The CLI (`cli.ts`) does all reading and writing; this module only computes.
- `scripts/mutation/github-artifacts.ts` — Pure logic that decides which `mutation-report` artifact `npm run mutation:pull` should download from GitHub. It picks the newest non-expired report uploaded by a scheduled sweep on `main`, or says why none exists. It makes no GitHub calls and writes no files; `pull-report.ts` does both.
- `scripts/mutation/local-policy.ts` — Decides which mutation-testing shards a local sweep runs, based on which shards already have reports from earlier evenings. It is the pure, testable half of `run-shards.ts`, so the resumability rule lives outside the CLI. There is no "run everything in one go" mode. The full scope is always sharded (`npm run mutation:full`).
- `scripts/mutation/mutate-scope.ts` — Defines the Stryker mutation-testing scope by reading the `mutate` globs from `stryker.json` at call time, instead of keeping a hand-maintained module list. A hand-copied list drifts when modules are added, which is how several modules once went unmeasured. The file also supplies the per-file line counts used to size shards, and a pure helper for intersecting a diff with the scope.
- `scripts/mutation/pull-report.ts` — CLI script (`npm run mutation:pull`) that downloads the newest GitHub mutation-testing sweep report from the `main` branch and installs it locally. It then folds the report into the committed mutation baseline, the same way CI does, so the report and the baseline can't disagree. The user reviews the baseline diff and commits it. Requires the GitHub CLI (`gh`) to be logged in.
- `scripts/mutation/run-diff.ts` — Entry point for `npm run mutation`: runs Stryker mutation testing only on the mutable source files changed on the current branch (whole files, not lines) relative to a base ref, then grades the result with the per-file baseline ratchet. It never records a baseline (`--update` is not forwarded), so a partial run can't erase the stored one.
- `scripts/mutation/run-shards.ts` — CLI entry point for `npm run mutation:full`. It runs the whole Stryker mutate scope on one machine as a series of shards, one at a time. Each shard's report is kept on disk. Stryker writes no report when killed mid-run, so one long unsharded pass would bank nothing if interrupted. With shards, a stopped sweep keeps the finished shards and resumes at the next one. The baseline is updated only once every shard has a report.
- `scripts/mutation/sharding.ts` — Builds the shards for the local full mutation sweep (`npm run mutation:full`) by balancing source line counts instead of using a hand-maintained module list. Because shards are built from line counts over a file list supplied by the caller, new modules are picked up automatically, which avoids the drift that left several modules unmeasured. A separate, smaller shard plan exists for the GitHub sweep.
- `scripts/mutation/stryker-run.ts` — Runs a single Stryker invocation sized for the current machine. It is the shared core of both mutation entry points (`run-diff`, `run-shards`), so that every run gets the same concurrency, per-worker heap cap, scratch-directory sweep and OOM-loop abort. Calling `npx stryker` directly would skip the heap cap.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
