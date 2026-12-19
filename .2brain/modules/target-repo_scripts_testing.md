---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: scripts/testing/
files: 9
updated: 2026-12-19T04:54:27.454071+00:00
---

# scripts/testing/

## Purpose

`scripts/testing/` holds the tooling that runs the repo's tests and checks on them. It decides how hard a machine can be pushed, orders tests reproducibly, runs the layered suites, gates commits on staged tests, and reports on results. It also has two report-only checks, a scaffold measurement and an OpenAPI mock smoke test. They run on request and are not part of the commit gate.

## Key parts

- **Suite execution**
  - `suites.ts` defines each test layer, keyed by the name an `npm run test:*` script passes. For each layer it records the jest path patterns the layer owns and whether its files may run side by side. It is a separate file because `run-suite.ts` runs on import, so the runner and the staged-tests step can't both read the table from the runner.
  - `run-suite.ts` is the CLI wrapper behind `npm run test:integration` and similar. It runs a layer as sequential jest processes. It shards the layer and caps workers and heap, because jest keeps roughly 70 MB per test file in the process.
- **Resource and ordering policy**
  - `machine-budget.ts` is the single place that turns available memory (`process.availableMemory()`, not `os.totalmem()`) and a caller's declared per-unit cost into worker counts, heap caps and shard counts. An explicit environment variable beats the heuristics. `JEST_WORKERS` is the exception: it is clamped to what the memory budget can feed.
  - `order-seed.ts` derives the shuffle seed from the commit, so one commit always gives one test order. A red run can be replayed with `--seed=<n>`. Jest shuffles tests inside a file only (`--randomize`). The frontend has its own `order-seed.ts` that derives its seed the same way.
- **Commit gate**
  - `run-staged-tests.ts` backs `npm run test:staged`, the last step of `.husky/pre-commit`. It runs, file by file, the staged integration, contract and fuzz tests that the light gate (`complete:light:gates`) skips because they need `mongod`.
- **Reporting**
  - `report-results.ts` (`npm run test:report`) reads a Jest-style JSON report and prints results grouped by module, plus where the time went. It never gates the build. The frontend has a declared fork of it that is not listed in `SHARED_FILES` and is not checked.
- **Contract and scaffold checks (not in the commit gate)**
  - `run-prism-smoke-test.ts` (`npm run test:prism`) starts a Prism mock server on `openapi.yaml`, probes one route, and exits 0 or 1. It checks that the spec is complete enough to mock. It is kept out of pre-commit because it binds a real port.
  - `measure-scaffold.ts` (`npm run measure:scaffold`) checks that a freshly scaffolded module passes the repo's own gate. It scaffolds two modules in a scratch copy, runs the compile, lint, module-test, cross-cutting-rule and docs-build checks, and prints a PASS/FAIL summary. It takes minutes. Run it after changing `scripts/scaffold/` or the shared files the scaffolder touches.
  - `scratch-copy.ts` builds the disposable checkout copy that the `measure:*` scripts damage freely. It symlinks dependencies instead of reinstalling them, because the measurement concerns the state of the source.

## How it connects

- **Repository root:** the scripts are exposed through root `package.json` entries (`test:*`, `measure:scaffold`, `test:report`, `test:prism`). `run-staged-tests.ts` is wired into `.husky/pre-commit`. `run-prism-smoke-test.ts` reads the root `openapi.yaml`. `scratch-copy.ts` copies and symlinks from the root checkout.
- **`scripts/`:** `measure-scaffold.ts` exercises the scaffolder in `scripts/scaffold/` and exists to catch regressions there. Other scripts under `scripts/` also contribute the light gate and the cross-cutting rules that these tools invoke or that depend on them.
- **`scripts/mutation/`:** the evidence given here doesn't describe a specific relationship beyond their being linked in the dependency graph. The mutation tooling is a sibling concern that likely shares the memory and worker budgeting, so check the code before relying on that.

## Where to start

- `suites.ts`: it is short, and it shows which layers exist and what each owns. Both the runner and the staged-tests step use it.
- `run-suite.ts`, then `machine-budget.ts`: they show how a layer becomes memory-bounded jest processes, and why runs are sharded and capped.

## Connected modules
```mermaid
flowchart LR
    m_scripts_testing["scripts/testing/"]
    m_scripts["scripts/<br/>40 files"]
    m_scripts_mutation["scripts/mutation/<br/>14 files"]
    m_scripts_testing --- m_scripts
    m_scripts_testing --- m_scripts_mutation
    style m_scripts_testing stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_mutation|scripts/mutation/]]

## Files
- `scripts/testing/machine-budget.ts` — Single place that decides how hard the test runners may push the current machine. It reads available memory (`MemAvailable` via `process.availableMemory()`, not `os.totalmem()`) and the caller's declared per-unit cost, then produces worker counts, per-process heap caps, and shard counts. An explicit environment variable always beats the heuristics. The one exception is `JEST_WORKERS`, which is clamped to what the memory budget can feed.
- `scripts/testing/measure-scaffold.ts` — Implements `npm run measure:scaffold`, a report-only check of whether a freshly scaffolded module passes the repo's own gate. It copies the checkout to a scratch directory, scaffolds two modules there, runs the checks a developer would run next, and prints a PASS/FAIL summary. It takes minutes, so it is not part of the commit gate. Run it after changing `scripts/scaffold/` or shared files the scaffolder touches (the roles YAML, the conformance fixture). It covers what the scaffolder's unit tests can't: compiling, linting, the generated module's own tests, cross-cutting rules, and the docs build.
- `scripts/testing/order-seed.ts` — Computes the shuffle seed used for every backend test run. The seed is derived from the commit, so one commit always yields one test order. Anyone on that commit can replay a red run with `--seed=<n>`. A new commit gives a new order, so a test that depends on its neighbour fails on the commit that introduces the dependency. Jest shuffles tests inside a file only, never the files themselves (`--randomize`). The frontend derives its seed the same way in its own `order-seed.ts`.
- `scripts/testing/report-results.ts` — A `tsx` CLI script (`npm run test:report`) that reads a Jest-style JSON test report and prints a summary a raw log can't give: results grouped by module and where the time went. It only reports; it never gates the build. The frontend has a declared, unchecked fork of this file (not listed in `SHARED_FILES`).
- `scripts/testing/run-prism-smoke-test.ts` — A script (`npm run test:prism`) that starts a Prism mock server against `openapi.yaml`, probes one route, and exits 0 or 1. Prism serves the spec's own examples, so a passing run shows the OpenAPI document is complete enough to mock, which makes this a contract smoke test rather than an app test. It is kept out of the pre-commit gate because it binds a real port.
- `scripts/testing/run-staged-tests.ts` — A script behind `npm run test:staged`, the last step of `.husky/pre-commit`. It runs, file by file, every staged test that the light gate (`complete:light:gates`) does not cover: the integration, contract and fuzz files. The light gate skips every suite that needs `mongod`. Without this step, a new integration test would first run at merge time, far from the commit that broke it.
- `scripts/testing/run-suite.ts` — CLI wrapper that runs one test layer (`npm run test:integration` and similar) as sequential jest processes, so a large layer doesn't exhaust memory on a weak machine. Jest keeps roughly 70 MB per test file in the process, so the wrapper bounds that retention by sharding and capping workers and heap. It is the home for memory-aware jest invocation, in place of a bare `jest` call.
- `scripts/testing/scratch-copy.ts` — Builds a disposable copy of the checkout that the `measure:*` scripts can freely damage (strip the shop, scaffold a module) before running the repo's own checks against what remains. The measurement concerns the state of the *source* after a change, so dependencies are symlinked rather than reinstalled.
- `scripts/testing/suites.ts` — Defines the test layers, keyed by the name that each `npm run test:*` script passes. For each layer it records which jest path patterns the layer owns and whether its files may run side by side. It is a separate file so the layer runner and the staged-tests step can read one list. `run-suite.ts` runs on import, so it can't be imported for its table.

---
[[target-repo_INDEX|← target-repo index]]
