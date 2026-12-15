---
source: scripts/testing/order-random.ts
source_sha256: 61c410550c6a038ae8388bc6fb139b5f62392c2b8ad897ee76f7a299999fdd21
context_sha256: 99cf18094b42cc40640014f5f922405461f50a3b27b8b9078d0b7d8ea5b8cb6f
generated_at: 2026-12-14T10:16:22.280414+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/order-random.ts

## Purpose
Entry point for `npm run test:order-random`. It runs the integration, contract and fuzz test layers one after another, with test order shuffled and the same seed used for every layer. The aim is to surface order-dependent tests. Each layer runs as its own process so it keeps its own memory-bounded shards. Running all three in one process hit Node's heap ceiling.

## Key elements
- `LAYERS` — `['integration', 'contract', 'fuzz']`, in run order.
- `passthrough` — the caller's CLI arguments (`process.argv.slice(2)`), forwarded to every layer.
- `seedArgument` — the caller's `--seed=<n>` if present. Otherwise it is `--seed=<Date.now() in seconds>`. It is printed first as `[order-random] --seed=…`, so a run that dies midway still names its seed.
- Layer loop — for each layer, `spawnSync('npx', ['tsx', 'scripts/testing/run-suite.ts', layer, '--keep-going', '--randomize', '--showSeed', ...passthrough (minus the seed), seedArgument])`. It runs with `cwd: REPO_ROOT` and `stdio: 'inherit'`. A layer counts as red if its exit status is non-zero.
- Final check — if any layer was red, it logs `[order-random] red: <layers> (<seed>)` to stderr and exits 1.

## Relationships
- Imports `REPO_ROOT` from `scripts/modules-on-disk.ts` and uses it as the working directory for the spawned test processes.

## Notes
- `--randomize` shuffles tests inside a file, not the files themselves, so sharding loses no shuffling.
- A red shard does not stop the next one (`--keep-going`). A red layer does not stop the next layer. A night therefore reports every failure, and the script exits red if any layer failed.
- The seed is always passed last, and any duplicate of it in the passthrough arguments is filtered out, so exactly one `--seed` goes to each layer.
- Extra arguments apply to every layer.
- To reproduce a run, pass the printed `--seed=<n>`.
