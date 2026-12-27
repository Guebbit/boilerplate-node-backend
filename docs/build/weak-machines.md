---
type: concept
audience: [developer]
---

# Weak Machines

Every other page here assumes the suite fits. This one is about the machine where it doesn't — a
laptop with 14 GB and no swap, a small CI container, a dev box already running the docker stack.

The failure is quiet, which is what makes it worth a page. A jest worker that is OOM-killed
mid-file does not print "out of memory": the run reports the files that finished, exits non-zero
somewhere unrelated, and the missing assertions look like they passed. **A suite that is too big
for its machine reports green while measuring less than it claims.**

## Start here — the two mechanisms

Nothing here changes what a test asserts. Two separate knobs, for two separate resources:

| Mechanism       | Bounds       | Where it lives                                       | Costs you       |
| --------------- | ------------ | ---------------------------------------------------- | --------------- |
| **Sharding**    | memory       | `scripts/testing/run-suite.ts` + `machine-budget.ts` | wall-clock time |
| **Depth knobs** | time, memory | `tests/support/knobs.ts`, read from `.env`           | rigour          |

Sharding is free in the sense that matters — it runs exactly the same tests, just not all in one
process. Turning a depth knob down is not free: the suite asks fewer questions. Reach for the
first before the second.

## Why shards and not a bigger heap

Jest gives every test file a fresh module registry, but the **process** keeps what that registry
allocated: measured at roughly 70 MB per integration file, and 120 MB assumed per contract file
(`fileRetentionMb` in `scripts/testing/suites.ts`). Over the integration layer's hundreds of test files that is
over 10 GB of retention in one process, and the run dies long before the last file.

`--max-old-space-size` moves the ceiling; it does not stop the climb. A process that **exits**
every N files does, and `--shard` is jest's own way to say which N.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 40, 'rankSpacing': 45}}}%%
flowchart TD
    Start["npm run test:integration"] --> Budget["machine-budget.ts reads\nMemAvailable, not totalmem"]
    Budget --> Calc["files-per-shard = budget / per-file retention"]
    Calc --> S1["shard 1/9\njest exits, memory returns"]
    S1 --> S2["shard 2/9\nfresh process"]
    S2 --> S3["...\none shard live at a time"]
    S3 --> Done["every file ran,\npeak was one shard"]

    OldWay["one process, every file of the layer"] -.-> OOM["OOM-killed at file ~40;\nthe rest never ran and\nnothing said so"]

    classDef ok fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef proc fill:#ddd6fe,stroke:#7c3aed,color:#111827;
    classDef bad fill:#fee2e2,stroke:#dc2626,color:#111827;
    class Start,Budget,Calc proc;
    class S1,S2,S3,Done ok;
    class OldWay,OOM bad;
```

**`MemAvailable`, not `totalmem`.** The earlier heuristic multiplied total RAM by a core count; on
a 15 GB machine with 6.6 GB actually free it authorised eleven workers at ~905 MB each, and the OOM
killer took them mid-run while every test still reported passing. What is free now is the only
number that predicts whether the next worker survives.

**A worker is budgeted for its cold peak.** While ts-jest compiles from a cold cache (every new
worktree or merge) one worker spikes to ~2.6 GB, and jest recycles only after a file ends, so each
parallel worker is sized for the 1 GB recycle limit plus that peak (`workerFootprintMb`). A
`JEST_WORKERS` that would give a worker less is clamped to what the budget feeds, with one line
printed; an override that fits is honoured.

**Sharding only starts where the machine runs out.** The per-shard size is the budget, capped by a
guard rail (`MAX_SHARD_PEAK_MB`, 8 GB) that exists only to stop a momentarily-idle machine sizing
one enormous shard it cannot sustain an hour later. The rail sits high on purpose: 8 GB is ~101
integration files or ~59 contract files per shard, so a machine with real headroom runs those layers
in a handful of shards. A layer with no more files than one shard takes runs in one, where `--shard`
is never passed, and so do the parallel layers (cross-cutting, unit).

| Machine                                     | integration files/shard | contract files/shard | sharding cost    |
| ------------------------------------------- | ----------------------- | -------------------- | ---------------- |
| roomy box, 8 GB or more spare               | ~101                    | ~59                  | few extra boots  |
| a 6.6 GB-free box, unpinned                 | ~50                     | ~30                  | more extra boots |
| the same box, `JEST_PROCESS_BUDGET_MB=2600` | ~21                     | ~12                  | many extra boots |

A layer runs in as many shards as its file count divided by that figure, rounded up.

A constrained machine does not rely on the rail — it sets `JEST_PROCESS_BUDGET_MB` below it. 2600 is
the figure measured green here: 19 files in one in-band shard peaked at 2407 MB RSS and passed,
where the whole layer, as it was then (75 files), in one process reached Node's heap ceiling and died at 448 s.

## Why in-band inside a shard

`integration`, `contract` and `fuzz` keep `--runInBand` within their shard. They share one
in-memory mongod and were written against one-file-at-a-time execution. So does any layer narrowed
to one worker (`JEST_WORKERS=1`), and it is then sharded like them: in band there is no worker to
recycle, so the shard boundary is the only reset. `unit` and `cross-cutting` run parallel workers
in a single shard.

`--workerIdleMemoryLimit` set **below** a worker's steady-state baseline is worse than the problem
it solves: jest finds every worker over budget the moment it goes idle and restarts it after every
single file. The limit belongs above the baseline, as a backstop for a leak, not as a routine.

## When a shard fails

The other shards still run, so one run finds every fault in the layer. The run is red, and its
last line names the shards that failed or crashed:

```
[test] integration: 2 of 6 shard(s) FAILED: 2 (crashed, incomplete), 5
```

| How the shard ended                                                           | Reads as                                                       | Its files                  |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------- |
| exit 1                                                                        | failed: a red test, a killed parallel worker or a failed setup | see the shard's own output |
| out of heap (SIGABRT, 134), OOM killer (SIGKILL, 137), any other, never began | crashed, incomplete                                            | some may never have run    |
| SIGINT or SIGTERM (130, 143), as on Ctrl-C                                    | interrupted                                                    | no further shard starts    |

With `JEST_SHARD` the line counts the slice this run had:
`1 of 2 shard(s) in this slice of 6 FAILED: 4`. A layer with fewer shards than slices leaves some
slices empty: they pass, and say `no shard for slice 4/4`.

If jest cannot even list the layer's files, the run is red before any shard starts.

This is inside one layer. `npm test` still chains the layers with `&&`, so the layers after a red
one do not start. `--unsharded` is one process and has no shards to report.

## The depth knobs

All three are read in `tests/support/knobs.ts` (`TEST_RACE_SIZE` in `tests/support/race.ts`) and promoted from `.env` by `jest.config.js` — an
allowlist, never a wholesale merge, so a live rate limit in `.env` can never reach a worker.
Nothing under `src/` reads them: **a knob changes what a suite asks, never what the code answers.**

| Knob                 | Default | Floor | Costs one                              |
| -------------------- | ------- | ----- | -------------------------------------- |
| `TEST_PROPERTY_RUNS` | 300     | 10    | function call — cheap, turn this first |
| `TEST_FUZZ_RUNS`     | 12      | 1     | HTTP request against a real database   |
| `TEST_RACE_SIZE`     | 10      | 2     | simultaneous in-flight request         |

Each has a floor because a vacuous suite is worse than a slow one: `numRuns: 0` and a race of one
both pass by construction. Nonsense reads as unset rather than as zero, so a typo gets the
documented default instead of silent green.

`TEST_RACE_SIZE` only goes **down** usefully. `tests/support/setup-environment.ts` raises the auth limiters to
10000 under test, so there is no ceiling to hit on the way up — only more simultaneous requests and
DB writes for a machine that may not have the memory to spare.

## What does not fit, at any setting

Mutation testing. Sharding and depth knobs do not rescue it, and it is better to know that than to
leave a run going overnight.

Measured on a 14 GB / 16-core machine with no swap:

| Run                                  | Result                                                    |
| ------------------------------------ | --------------------------------------------------------- |
| Standard scope, full                 | 14,297 mutants at 2–3/min ≈ **42 h**                      |
| Deep scope, one line-packed shard    | 403 mutants at ~150 s each ≈ **15 h**                     |
| Deep scope, dry run                  | 12–15 min, and OOMs on a widely-imported `--mutate`       |
| Standard scope, 10 well-tested files | 626 mutants, **completes** — this is the shape that works |

Three things make mutation different in kind from the test layers:

- **The dry run is indivisible.** It executes the whole related-test closure in one process to
  build the per-test coverage map. It cannot be sharded, and it is where the deep scope OOMs.
- **Fewer files is not cheaper.** With `enableFindRelatedTests`, cost follows the _related-test
  closure_, not the file count. Five files under `src/infrastructure/runtime` pull in more of the
  suite than thirteen scattered ones, because everything imports them.
- **A killed run yields nothing.** Stryker writes its JSON at the end, so a `timeout` produces no
  partial report — unlike a killed jest shard, which at least tells you which files passed.

On a machine this size, scope mutation runs by **what completes**, not by what fits a line budget.
See [Mutation Testing](./mutation-testing.md) for the scoping itself, and
[Coverage & Confidence](./coverage-and-confidence.md) for what the resulting numbers are worth.

## Recipes

```bash
# Let the runner size itself — the default, and usually right.
npm run test:integration

# Pin it, when the runner's guess is wrong for this box.
JEST_SHARDS=12 npm run test:integration

# Run ONE slice of a layer and nothing else (CI runs one per matrix job).
JEST_SHARD=2/4 npm run test:integration

JEST_WORKERS=1 npx jest path/to/one.test.ts

# Give a layer a night's rigour instead of a minute's.
TEST_PROPERTY_RUNS=5000 npm run test:unit

# Make the generative layers fit a very small machine.
TEST_FUZZ_RUNS=3 npm run test:fuzz
```

`JEST_WORKERS` and `JEST_WORKER_MEMORY_MB` also work from `.env`, and a real environment variable
always beats the file — so a one-off run goes lower without editing anything. `jest.config.js` sets
the worker recycle limit only for more than one worker, so `JEST_WORKERS=1 npx jest <file>` runs in
band by itself.

## Read next

- [Testing — Quick Start](./testing-quickstart.md) — what to run day to day
- [Integration Testing](./integration-testing.md) — the layer that needs this most
- [Property Testing](./property-testing.md) and [Fuzz Testing](./fuzz-testing.md) — what the depth
  knobs are turning down
- [Mutation Testing](./mutation-testing.md) — the run that does not fit
