---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: scripts/mutation/
files: 14
updated: 2026-12-14T09:38:08.097627+00:00
---

# scripts/mutation/

## Purpose

`scripts/mutation/` runs and grades mutation testing (Stryker) for the repo. It covers local runs (diff-only and sharded full sweeps), a GitHub CI sweep that splits work across shards and waves, and a per-file score "ratchet". The ratchet compares each file's mutation score with a committed baseline, because Stryker's global thresholds can let a strong file hide a weak one.

## Key parts

- **Ratchet** (`baseline.ts`, `check-baseline.ts`): `baseline.ts` reads Stryker's JSON report, scores each file and compares it with the committed baseline. A regression fails, an improvement raises the baseline, and a new file is recorded at its first score. Nothing lowers a baseline on its own. `check-baseline.ts` is the CLI that grades the last report without running Stryker.
- **Local entry points** (`run-diff.ts`, `run-shards.ts`, `stryker-run.ts`):
  - `run-diff.ts` backs `npm run mutation`. It mutates only the source files changed against a base ref and never records a baseline.
  - `run-shards.ts` backs `npm run mutation:full`. It runs the full scope one shard at a time, keeps each shard's report so an interrupted sweep resumes, and updates the baseline only once every shard has a report.
  - `stryker-run.ts` is the shared single-run core. It sets concurrency, the per-worker heap cap, scratch cleanup and OOM-loop abort.
- **Scope and sharding** (`mutate-scope.ts`, `sharding.ts`, `local-policy.ts`): `mutate-scope.ts` reads the `mutate` globs from `stryker.json` and lists mutable files with line counts. `sharding.ts` balances local shards by line count. `local-policy.ts` is the pure rule for which shards still need to run.
- **GitHub sweep** (`ci/`):
  - `waves.ts` is the pure planner. A shard that times out is re-planned as smaller pieces in the next wave.
  - `merge.ts` combines shard reports into one HTML page, one JSON report and one run summary. It can also overlay a partial local run onto a whole report.
  - `slice-ignorer.ts` is a Stryker ignorer plugin that limits a run to a line slice of one file. A node that crosses a slice edge is tested by both neighbouring slices.
  - `cli.ts` is the CI-only entry point. Each step in `mutation.yml` and `mutation-wave.yml` calls one of its subcommands.
- **Pulling CI results** (`pull-report.ts`, `github-artifacts.ts`): `pull-report.ts` backs `npm run mutation:pull`. It downloads the newest merged report using the `gh` CLI, writes it where a local run would, and folds the baseline from it. `github-artifacts.ts` is the pure logic that picks which artifact to download.

## How it connects

The module depends on the repository root, for `stryker.json`, the committed baseline, `package.json` npm scripts and the `mutation.yml` / `mutation-wave.yml` workflows. It also depends on `scripts/` and on `scripts/contracts/` and `scripts/testing/`, which the dependency graph lists as connected. The evidence here does not show what it uses from them. It is split into pure, testable planning modules (`waves.ts`, `merge.ts`, `local-policy.ts`, `github-artifacts.ts`, `sharding.ts`) and thin CLIs that do the file I/O and process spawning.

## Where to start

- `baseline.ts`: defines the ratchet rules that every run, local or CI, is graded against.
- `stryker-run.ts`, then `run-diff.ts` or `run-shards.ts`: shows how a local run is built. For the CI path, read `ci/waves.ts` and `ci/cli.ts`.

## Connected modules
```mermaid
flowchart LR
    m_scripts_mutation["scripts/mutation/"]
    m_scripts["scripts/<br/>35 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_testing["scripts/testing/<br/>9 files"]
    m_scripts_mutation --- m_scripts
    m_scripts_mutation --- m_scripts_contracts
    m_scripts_mutation --- m_scripts_testing
    style m_scripts_mutation stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_contracts|scripts/contracts/]] · [[target-repo_scripts_testing|scripts/testing/]]

## Files
- `scripts/mutation/baseline.ts` — Implements the per-file mutation-score ratchet. Stryker's thresholds are global, so a strong file can hide a weak one. This module reads Stryker's JSON report, computes a score for each file, and compares those scores with a committed baseline file. A file that drops below its baseline is a regression. A file that improves has its baseline raised. A new file is recorded at whatever it first scores, including `0`. Nothing in this module lowers a baseline on its own.
- `scripts/mutation/check-baseline.ts` — A CLI script that implements a per-file mutation-testing "ratchet". It compares the per-file mutation scores from the last Stryker run (the report written by the `json` reporter) against the recorded baseline (located by `BASELINE_PATH` in `scripts/mutation/baseline.ts`), failing if any file regressed. It does not run Stryker itself, so the check is cheap and can be split across CI steps.
- `scripts/mutation/ci/cli.ts` — The command-line entry point for the GitHub mutation-testing sweep. Each step in `mutation.yml` and `mutation-wave.yml` calls one subcommand. The planning and merging logic lives in the pure modules beside this file (`waves.ts`, `merge.ts`). This file only does argument parsing, file I/O and printing. It is CI-only: `npm run mutation:full` does not use it and keeps its own `stryker.json` run.
- `scripts/mutation/ci/merge.ts` — Folds the Stryker reports from every shard of a GitHub mutation sweep into one report: one HTML page, one merged JSON report for the ratchet, and one run-page summary. It also lays a local partial run over a whole report (`overlayReport`), so the single report on disk stays whole after a diff run.
- `scripts/mutation/ci/slice-ignorer.ts` — A Stryker ignorer plugin that narrows a mutation run to a line slice of one file. The GitHub sweep uses it to split a file that is too slow for a single 6-hour job across several jobs without losing or changing any mutant. Stryker's `--mutate file:10-50` only mutates nodes wholly inside the range, so a node that crosses a slice edge (a function body, a schema object) would be mutated by no slice. This ignorer instead skips every subtree that does not touch the slice, so a node crossing an edge is tested by both neighbouring slices.
- `scripts/mutation/ci/waves.ts` — The pure planner for the GitHub mutation-testing sweep. It decides what each wave's matrix runs and what a failed shard becomes next. Per-line cost varies about 10× between files and can't be predicted cheaply, so the plan is allowed to be wrong. A shard that runs out of time comes back as smaller pieces in the next wave. The CLI (`cli.ts`) does all reading and writing; this module only computes.
- `scripts/mutation/github-artifacts.ts` — Decides which `mutation-report` artifact `npm run mutation:pull` should download. It is a pure selection module: `pull-report.ts` makes the GitHub calls and writes the files, and this file only picks an artifact from a list or says why none qualifies.
- `scripts/mutation/local-policy.ts` — Decides which mutation-testing shards a local sweep runs, based on which shards already have reports from earlier evenings. It is the pure, testable half of `run-shards.ts`, so the resumability rule lives outside the CLI. There is no "run everything in one go" mode. The full scope is always sharded (`npm run mutation:full`).
- `scripts/mutation/mutate-scope.ts` — Computes the Stryker mutation-testing scope by reading the `mutate` globs directly from `stryker.json`, rather than mirroring a hand-maintained module list that would drift as modules are added. It provides the list of mutable `.ts` files (with line counts for shard sizing) and helpers for checking whether specific files fall inside that scope.
- `scripts/mutation/pull-report.ts` — Backs `npm run mutation:pull`. It downloads the newest merged mutation-testing report from the GitHub sweep and writes the report JSON and `index.html` where a local run would write them. It then folds the mutation baseline from that report, the same way the sweep does, so the report and baseline cannot disagree. Requires the GitHub CLI, logged in with `gh auth login`. The script runs on import and exports nothing.
- `scripts/mutation/run-diff.ts` — Entry point for `npm run mutation`: runs Stryker mutation testing only on the mutable source files changed on the current branch (whole files, not lines) relative to a base ref, then grades the result with the per-file baseline ratchet. It never records a baseline (`--update` is not forwarded), so a partial run can't erase the stored one.
- `scripts/mutation/run-shards.ts` — CLI entry point for `npm run mutation:full`. It runs the whole Stryker mutate scope on one machine as a series of shards, one at a time. Each shard's report is kept on disk. Stryker writes no report when killed mid-run, so one long unsharded pass would bank nothing if interrupted. With shards, a stopped sweep keeps the finished shards and resumes at the next one. The baseline is updated only once every shard has a report.
- `scripts/mutation/sharding.ts` — Builds the shards for the local full mutation sweep (`npm run mutation:full`) by balancing source line counts instead of using a hand-maintained module list. Because shards are built from line counts over a file list supplied by the caller, new modules are picked up automatically, which avoids the drift that left several modules unmeasured. A separate, smaller shard plan exists for the GitHub sweep.
- `scripts/mutation/stryker-run.ts` — Runs a single Stryker invocation sized for the current machine. It is the shared core of both mutation entry points (`run-diff`, `run-shards`), so that every run gets the same concurrency, per-worker heap cap, scratch-directory sweep and OOM-loop abort. Calling `npx stryker` directly would skip the heap cap.

---
[[target-repo_INDEX|← target-repo index]]
