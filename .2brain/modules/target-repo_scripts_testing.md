---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: scripts/testing/
files: 9
updated: 2026-12-14T09:38:24.410161+00:00
---

# scripts/testing/

## Purpose

`scripts/testing/` holds the repo's test-running and test-measurement tooling behind the `npm run test:*` and `measure:*` scripts. It decides which test layers exist, runs them in memory-bounded shards, runs staged tests at commit time, and reports on results. It also hosts report-only checks that run outside the commit gate (scaffold and Prism smoke checks).

## Key parts

- **Layer definitions and runner**
  - `suites.ts` is the shared table of test layers. For each layer it records the jest path patterns it owns and whether its files may run in parallel. It is separate from the runner because `run-suite.ts` executes on import.
  - `run-suite.ts` is the CLI wrapper that runs one layer as sequential jest processes. Each process exits after N files, which keeps a large layer under Node's heap ceiling.
  - `order-random.ts` runs the integration, contract and fuzz layers back to back through `run-suite.ts`, with shuffled order and one shared seed, to expose order-dependent tests.
- **Resource sizing**
  - `machine-budget.ts` is the single place that chooses worker counts, per-process heap caps and shard counts. It sizes from currently available memory and the caller's declared per-unit cost. An explicit environment variable always overrides it.
- **Commit-time gate**
  - `run-staged-tests.ts` (`npm run test:staged`) is the last step of `.husky/pre-commit`. It runs each staged integration, contract and fuzz test file, since the light gate skips suites that need `mongod`.
- **Reporting and smoke checks (not in the commit gate)**
  - `report-results.ts` (`npm run test:report`) reads a Jest-style JSON report and prints results by module and where the time went. It never gates the build.
  - `run-prism-smoke-test.ts` (`npm run test:prism`) starts a Prism mock server against `openapi.yaml`, probes one route and exits 0 or 1. It is a contract smoke test, and it is kept out of pre-commit because it binds a real port.
- **Scaffold measurement**
  - `measure-scaffold.ts` (`npm run measure:scaffold`) scaffolds two modules in a scratch copy of the checkout. It then runs compile, lint, the module's own tests, cross-cutting rules and the docs build, and prints PASS/FAIL. It takes minutes.
  - `scratch-copy.ts` builds the disposable checkout copy that the `measure:*` scripts can damage freely. Dependencies are symlinked rather than reinstalled.

## How it connects

- **Repository root:** the scripts here are wired to `package.json` entries (`test:*`, `measure:*`) and to `.husky/pre-commit`. They read root files such as `openapi.yaml`, and `measure-scaffold.ts` copies the whole checkout.
- **`scripts/`:** `measure-scaffold.ts` exercises `scripts/scaffold/`. Rerun it after changing the scaffolder or the shared files it touches (the roles YAML, the conformance fixture).
- **`scripts/mutation/`:** the evidence given here doesn't describe a specific relationship beyond the dependency-graph link, so none is claimed.

## Where to start

- `suites.ts`: the one table that defines what each test layer is, and it is read by both the layer runner and the staged-tests step.
- `run-suite.ts`, together with `machine-budget.ts`: how a layer actually executes and how the memory and shard limits are chosen.

## Connected modules
```mermaid
flowchart LR
    m_scripts_testing["scripts/testing/"]
    m_scripts["scripts/<br/>35 files"]
    m_scripts_mutation["scripts/mutation/<br/>14 files"]
    m_scripts_testing --- m_scripts
    m_scripts_testing --- m_scripts_mutation
    style m_scripts_testing stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_mutation|scripts/mutation/]]

## Files
- `scripts/testing/machine-budget.ts` — Single place that decides how hard the test runners may push the current machine: worker counts, per-process heap caps, and shard counts. It sizes from currently available memory (`process.availableMemory()`, i.e. `MemAvailable` or the cgroup limit) plus the caller's declared per-unit cost, never `os.totalmem()` alone. An explicit environment variable always wins over any heuristic here.
- `scripts/testing/measure-scaffold.ts` — Implements `npm run measure:scaffold`, a report-only check of whether a freshly scaffolded module passes the repo's own gate. It copies the checkout to a scratch directory, scaffolds two modules there, runs the checks a developer would run next, and prints a PASS/FAIL summary. It takes minutes, so it is not part of the commit gate. Run it after changing `scripts/scaffold/` or shared files the scaffolder touches (the roles YAML, the conformance fixture). It covers what the scaffolder's unit tests can't: compiling, linting, the generated module's own tests, cross-cutting rules, and the docs build.
- `scripts/testing/order-random.ts` — Entry point for `npm run test:order-random`. It runs the integration, contract and fuzz test layers one after another, with test order shuffled inside each file and the same seed for every layer. This surfaces order-dependent tests. Layers run separately through a `run-suite.ts` script so each keeps its own memory-bounded shards. Running all three in one process hit Node's heap ceiling.
- `scripts/testing/report-results.ts` — A `tsx` CLI script (`npm run test:report`) that reads a Jest-style JSON test report and prints a summary a raw log can't give: results grouped by module and where the time went. It only reports; it never gates the build. The frontend has a declared, unchecked fork of this file (not listed in `SHARED_FILES`).
- `scripts/testing/run-prism-smoke-test.ts` — A script (`npm run test:prism`) that starts a Prism mock server against `openapi.yaml`, probes one route, and exits 0 or 1. Prism serves the spec's own examples, so a passing run shows the OpenAPI document is complete enough to mock, which makes this a contract smoke test rather than an app test. It is kept out of the pre-commit gate because it binds a real port.
- `scripts/testing/run-staged-tests.ts` — A script behind `npm run test:staged`, the last step of `.husky/pre-commit`. It runs, file by file, every staged test that the light gate (`complete:light:gates`) does not cover: the integration, contract and fuzz files. The light gate skips every suite that needs `mongod`. Without this step, a new integration test would first run at merge time, far from the commit that broke it.
- `scripts/testing/run-suite.ts` — A CLI wrapper (`#!/usr/bin/env tsx`) that runs one test layer (e.g. via `npm run test:integration`) as sequential jest processes. It exists to bound how much memory a layer holds at once on a low-memory machine, which no jest CLI flag does on its own. Jest keeps roughly 70 MB per test file in the process, so a large layer can hit Node's heap ceiling. Splitting the run into shards, where each process exits after N files, stops that climb.
- `scripts/testing/scratch-copy.ts` — Builds a disposable copy of the checkout that the `measure:*` scripts can freely damage (strip the shop, scaffold a module) before running the repo's own checks against what remains. The measurement concerns the state of the *source* after a change, so dependencies are symlinked rather than reinstalled.
- `scripts/testing/suites.ts` — Defines the test layers that `npm run test:*` scripts select by name. For each layer it records which jest path patterns it owns and whether its files may run in parallel. It lives in its own file so the layer runner and the staged-tests step can read one shared table. `run-suite.ts` runs on import, so it can't be imported for this data.

---
[[target-repo_INDEX|← target-repo index]]
