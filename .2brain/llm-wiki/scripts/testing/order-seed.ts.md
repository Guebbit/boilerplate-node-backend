---
source: scripts/testing/order-seed.ts
source_sha256: 6466501699288886ebc3e5a06fcb872b4d4ec2a8cac48fd2b9c4a6ceb464b663
context_sha256: f6222c8313a6e689ece0299f08ff0393bc1a1b00027b7037914b575260af64ea
generated_at: 2026-12-19T04:33:55.811775+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/order-seed.ts

## Purpose
Computes the shuffle seed used for every backend test run. The seed is derived from the commit, so one commit always yields one test order. Anyone on that commit can replay a red run with `--seed=<n>`. A new commit gives a new order, so a test that depends on its neighbour fails on the commit that introduces the dependency. Jest shuffles tests inside a file only, never the files themselves (`--randomize`). The frontend derives its seed the same way in its own `order-seed.ts`.

## Key elements
- `seedOf(sha)`: parses the first 7 hex characters of a sha as a base-16 integer. That is 28 bits, so the result is a non-negative integer inside the 32-bit signed range jest accepts.
- `commitSeed()`: returns the seed of the commit under test. It uses `GITHUB_SHA` if set (in CI this is the PR's merge commit). Otherwise it runs `git rev-parse HEAD` in `REPO_ROOT` and trims the output.

## Relationships
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, used as the `cwd` for the `git` call.
- `scripts/testing/run-suite.ts`: a graph neighbor. Presumably it calls this module to get the seed for the test run, but the file content doesn't show that.
- `tests/unit/scripts/testing/order-seed.test.ts`: the unit test for this module.

## Notes
- `GITHUB_SHA` takes precedence over local `HEAD`. CI and local runs on the same checkout can therefore produce different seeds, since the CI sha is the merge commit.
- `seedOf` does no validation. A sha that doesn't start with hex digits gives a partial parse or `NaN`.
- `commitSeed()` calls `git` through `execFileSync`, so it throws if `git` fails. This happens when `GITHUB_SHA` is unset and the code isn't in a git checkout.
- The module header points to `docs/reference/tests.md#order-dependence` for more on order dependence.
