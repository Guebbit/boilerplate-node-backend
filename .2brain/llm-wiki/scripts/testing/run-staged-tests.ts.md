---
source: scripts/testing/run-staged-tests.ts
source_sha256: 4571df36305a0a3a8330701a9ff0b33e1423343053e81f5220df4d6d53fbe30c
context_sha256: 2471b04d47e12dca4a007c5d7d452bd744631d3063abf6ceff07d71c93229561
generated_at: 2026-12-14T10:16:48.777077+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/run-staged-tests.ts

## Purpose
A pre-commit script (`npm run test:staged`, the last step of `.husky/pre-commit`) that runs, file by file, every staged test the light gate does not cover: integration, contract and fuzz tests. The light gate (`complete:light:gates`) skips every suite that needs `mongod`, so without this a new integration test would first run at merge time, far from the commit that broke it.

## Key elements
This is a top-level script with no exports. It runs these steps in order:
- **Staged file listing**: `git diff --cached --name-only --diff-filter=AMR -z` run through `spawnSync` in `REPO_ROOT`. The `-z` flag gives NUL-separated paths, so quoting cannot mangle filenames. `AMR` keeps added, modified and renamed files and drops deleted ones. A non-zero git exit prints `[test:staged] git diff failed` and exits 1.
- **Filtering**: splits the output on `\0`, keeps paths for which `isOutsideLightGate(path)` is true, and requires the file to still exist on disk (a partial stage can drop one).
- **Early exit**: if no files remain, it logs `[test:staged] no staged integration/contract/fuzz test` and exits 0.
- **Test run**: otherwise it logs the file list and runs `npx jest --runInBand --passWithNoTests --runTestsByPath <files>` with inherited stdio. It exits with jest's status, or 1 if the status is null.

## Relationships
- `scripts/modules-on-disk.ts`: provides `REPO_ROOT`, used as the `cwd` for both `git` and `jest`, and as the base for the on-disk existence check.
- `scripts/testing/suites.ts`: provides `isOutsideLightGate`, the predicate that decides which staged paths count as non-light tests.

## Notes
- A failed `git` fails the commit. It is deliberately not treated as "nothing staged".
- Jest runs in band because these layers share one in-memory mongod, so their files must not run in parallel.
- `--runTestsByPath` takes exact paths, not regexes, and still honours `testPathIgnorePatterns`. Staged files under `tests/replicas`, `tests/broker` or `tests/storage` are dropped, and `--passWithNoTests` lets that empty run pass. Those suites need their own config and real services.
- Further reference: `docs/reference/package-scripts.md#test-scripts`.
