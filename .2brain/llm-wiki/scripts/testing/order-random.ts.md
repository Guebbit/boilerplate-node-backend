---
source: scripts/testing/order-random.ts
source_sha256: 61c410550c6a038ae8388bc6fb139b5f62392c2b8ad897ee76f7a299999fdd21
context_sha256: 99cf18094b42cc40640014f5f922405461f50a3b27b8b9078d0b7d8ea5b8cb6f
generated_at: 2026-12-14T07:26:40.797762+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/order-random.ts

## Purpose
Entry point for `npm run test:order-random`. It runs the integration, contract and fuzz test layers one after another, with test order shuffled inside each file and the same seed for every layer. This surfaces order-dependent tests. Layers run separately through a `run-suite.ts` script so each keeps its own memory-bounded shards. Running all three in one process hit Node's heap ceiling.

## Key elements
- `LAYERS`: `['integration', 'contract', 'fuzz']`, the layers shuffled, in run order.
- `passthrough`: the caller's own CLI arguments (`process.argv.slice(2)`), forwarded to every layer.
- `seedArgument`: the caller's `--seed=<n>` if given. Otherwise `--seed=` followed by `Date.now()` in seconds. It is printed first as `[order-random] --seed=…`, so a run that dies midway still names its seed.
- `red`: the result of mapping over `LAYERS` with `spawnSync('npx', ['tsx', 'scripts/testing/run-suite.ts', layer, '--keep-going', '--randomize', '--showSeed', ...passthrough (minus the seed), seedArgument])`. It uses `cwd: REPO_ROOT` and `stdio: 'inherit'`. It collects the layers that exited non-zero.
- Exit behavior: if any layer was red, it logs `[order-random] red: <layers> (<seed>)` to stderr and calls `process.exit(1)`. Otherwise it exits normally.

## Relationships
- Imports `REPO_ROOT` from `scripts/modules-on-disk.ts` and uses it as the working directory for each spawned process.

## Notes
- A red shard does not stop the next, because of `--keep-going`. A red layer does not stop the next layer. A run reports every broken test and exits 1 at the end if any layer failed.
- `--randomize` shuffles tests within a file, never the files themselves, so sharding loses no shuffling.
- Extra arguments go to every layer. Any `--seed=` in the passthrough is filtered out and the chosen seed appended last, so there is always exactly one seed. The filter compares whole arguments to `seedArgument`, so it only removes the argument that was chosen. If several `--seed=` arguments are passed, `find` picks the first, and the others stay in the list.
- To reproduce a night, rerun with the printed `--seed=<n>`.
