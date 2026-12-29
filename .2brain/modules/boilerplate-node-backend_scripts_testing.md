---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: scripts/testing/
files: 10
updated: 2026-12-29T05:31:20.206555+00:00
---

# scripts/testing/

## Purpose

`scripts/testing/` holds the tooling that runs and measures the repo's backend tests. It decides how hard a machine may be pushed, splits tests into layers and shards, seeds the test order, and reports results. It also holds a few slower checks that stay outside the commit gate, such as the Prism contract smoke test and the scaffold measurement.

## Key parts

- **Running tests**
  - `suites.ts` defines the test layers behind `npm run test:*`: the jest path patterns each layer owns and whether its files may run side by side.
  - `run-suite.ts` is the CLI wrapper for `npm run test:<layer>`. It runs a layer as sequential jest processes and shards large layers so memory stays bounded on small machines. It has an `--unsharded` mode for coverage and JSON reports.
  - `shard-report.ts` classifies how each shard ended and builds the final exit code and last log line. It is split out because `run-suite.ts` executes on import.
  - `run-staged-tests.ts` backs `npm run test:staged`, the last step of `.husky/pre-commit`. It runs the staged integration, contract and fuzz files that the light gate skips.
- **Resource and ordering policy**
  - `machine-budget.ts` is the single place that sets worker counts, per-process heap caps and shard counts. It uses `MemAvailable` and the caller's declared per-unit cost. An explicit environment variable wins, except that `JEST_WORKERS` is clamped to what memory can feed.
  - `order-seed.ts` derives the shuffle seed from the commit, so one commit always gives one order. A red run can be replayed with `--seed=<n>`. Jest shuffles tests within a file only.
- **Reporting**
  - `report-results.ts` (`npm run test:report`) reads a Jest-style JSON report and prints results grouped by module, plus where the time went. It only reports and never gates the build.
- **Checks outside the commit gate**
  - `run-prism-smoke-test.ts` (`npm run test:prism`) starts a Prism mock server against `openapi.yaml`, probes one route, and exits 0 or 1. It binds a real port, so it stays out of pre-commit.
  - `measure-scaffold.ts` (`npm run measure:scaffold`) scaffolds two modules in a scratch copy and runs the checks a developer would run next. It prints a PASS/FAIL summary and takes minutes.
  - `scratch-copy.ts` builds the disposable checkout copy for the `measure:*` scripts. It symlinks dependencies instead of reinstalling them.

## How it connects

- **Repository root:** The scripts are wired to `package.json` `npm run` entries and to `.husky/pre-commit`. They run against the root's `openapi.yaml` and jest setup.
- **`scripts/`:** This module sits under it. `measure-scaffold.ts` exercises `scripts/scaffold/`, and you should run it after changing the scaffolder or the shared files it touches.
- **`scripts/mutation/`:** A sibling tooling module in the dependency graph. The evidence here doesn't describe how the two interact.
- **`src/infrastructure/adapters/`:** The listed evidence doesn't describe how this module uses it. It is likely the code that the integration and contract tests, which run in these layers, exercise.
- **Frontend:** The frontend derives its seed the same way in its own `order-seed.ts`. It also has an unchecked fork of `report-results.ts` that isn't listed in `SHARED_FILES`.

## Where to start

- `suites.ts`: it is short and shows which test layers exist and what each one owns.
- `run-suite.ts`: it shows how a layer becomes sharded jest processes. Read it with `machine-budget.ts` for the sizing rules and `docs/build/weak-machines.md` for the failure handling.

## Connected modules
```mermaid
flowchart LR
    m_scripts_testing["scripts/testing/"]
    m_scripts["scripts/<br/>22 files"]
    m_scripts_mutation["scripts/mutation/<br/>14 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_scripts_testing --- m_scripts
    m_scripts_testing --- m_scripts_mutation
    m_scripts_testing --- m_src_infrastructure_adapters
    style m_scripts_testing stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_mutation|scripts/mutation/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]]

## Files
- `scripts/testing/machine-budget.ts` — This is the single place that decides how hard the test runners may push the current machine. It reads available memory (`MemAvailable`, not `os.totalmem()`) and the caller's declared per-unit cost. From those it works out worker counts, per-process heap caps and shard counts. An explicit environment variable always wins, because the operator's number is treated as a fact about their machine. The one exception is `JEST_WORKERS`, which is clamped to what the memory budget can feed.
- `scripts/testing/measure-scaffold.ts` — Implements `npm run measure:scaffold`, a report-only check of whether a freshly scaffolded module passes the repo's own gate. It copies the checkout to a scratch directory, scaffolds two modules there, runs the checks a developer would run next, and prints a PASS/FAIL summary. It takes minutes, so it is not part of the commit gate. Run it after changing `scripts/scaffold/` or shared files the scaffolder touches (the roles YAML, the conformance fixture). It covers what the scaffolder's unit tests can't: compiling, linting, the generated module's own tests, cross-cutting rules, and the docs build.
- `scripts/testing/order-seed.ts` — Computes the shuffle seed used for every backend test run. The seed is derived from the commit, so one commit always yields one test order. Anyone on that commit can replay a red run with `--seed=<n>`. A new commit gives a new order, so a test that depends on its neighbour fails on the commit that introduces the dependency. Jest shuffles tests inside a file only, never the files themselves (`--randomize`). The frontend derives its seed the same way in its own `order-seed.ts`.
- `scripts/testing/report-results.ts` — A `tsx` CLI script (`npm run test:report`) that reads a Jest-style JSON test report and prints a summary a raw log can't give: results grouped by module and where the time went. It only reports; it never gates the build. The frontend has a declared, unchecked fork of this file (not listed in `SHARED_FILES`).
- `scripts/testing/run-prism-smoke-test.ts` — A script (`npm run test:prism`) that starts a Prism mock server against `openapi.yaml`, probes one route, and exits 0 or 1. Prism serves the spec's own examples, so a passing run shows the OpenAPI document is complete enough to mock, which makes this a contract smoke test rather than an app test. It is kept out of the pre-commit gate because it binds a real port.
- `scripts/testing/run-staged-tests.ts` — A script behind `npm run test:staged`, the last step of `.husky/pre-commit`. It runs, file by file, every staged test that the light gate (`complete:light:gates`) does not cover: the integration, contract and fuzz files. The light gate skips every suite that needs `mongod`. Without this step, a new integration test would first run at merge time, far from the commit that broke it.
- `scripts/testing/run-suite.ts` — CLI wrapper behind `npm run test:<layer>` that runs one test layer as sequential jest processes. Its main job is bounding memory on a small machine: jest processes keep what they allocate across files, so a large layer is split into shards (a fresh process every N files) rather than relying on a bigger heap ceiling. It also supports an `--unsharded` mode that runs several suites in one process, for coverage and JSON reports.
- `scripts/testing/scratch-copy.ts` — Builds a disposable copy of the checkout that the `measure:*` scripts can freely damage (strip the shop, scaffold a module) before running the repo's own checks against what remains. The measurement concerns the state of the *source* after a change, so dependencies are symlinked rather than reinstalled.
- `scripts/testing/shard-report.ts` — Classifies how each jest shard ended and builds the final exit code and last log line for a test run. It lives in its own file because `run-suite.ts` executes on import, so tests could not load the logic from there. See `docs/build/weak-machines.md#when-a-shard-fails`.
- `scripts/testing/suites.ts` — Defines the test layers that `npm run test:*` scripts name: which jest path patterns each layer owns and whether its files may run side by side. It is a separate file so the layer runner and the staged-tests step can share one list. `run-suite.ts` executes on import, so it can't be imported just for its table.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
