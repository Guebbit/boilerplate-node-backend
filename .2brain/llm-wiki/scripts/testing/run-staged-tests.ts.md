---
source: scripts/testing/run-staged-tests.ts
source_sha256: 4571df36305a0a3a8330701a9ff0b33e1423343053e81f5220df4d6d53fbe30c
context_sha256: 2471b04d47e12dca4a007c5d7d452bd744631d3063abf6ceff07d71c93229561
generated_at: 2026-12-14T07:27:10.927868+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/run-staged-tests.ts

## Purpose
A script behind `npm run test:staged`, the last step of `.husky/pre-commit`. It runs, file by file, every staged test that the light gate (`complete:light:gates`) does not cover: the integration, contract and fuzz files. The light gate skips every suite that needs `mongod`. Without this step, a new integration test would first run at merge time, far from the commit that broke it.

## Key elements
This is a top-level script with no exports. It works in three steps:
- **Listing staged files:** runs `git diff --cached --name-only --diff-filter=AMR -z` in `REPO_ROOT`. The filter keeps added, modified and renamed files. Output is NUL-separated so filenames are not mangled by quoting. If `git` exits non-zero, the script logs the error and exits 1, so the commit fails rather than treating the failure as "nothing staged".
- **Filtering:** keeps paths where `isOutsideLightGate(path)` is true and the file still exists on disk. The existence check covers a partial stage that drops a file. If nothing remains, it logs `[test:staged] no staged integration/contract/fuzz test` and exits 0.
- **Running jest:** runs `npx jest --runInBand --passWithNoTests --runTestsByPath <files>` with inherited stdio, and exits with jest's status (1 if there is none).

## Relationships
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, used as the `cwd` for both spawned processes and to build the absolute paths for the existence check.
- `scripts/testing/suites.ts`: supplies `isOutsideLightGate`, which decides which staged paths count as integration, contract or fuzz tests.

## Notes
- Jest runs in band because these layers share one in-memory mongod, so their files must not run in parallel.
- `--runTestsByPath` takes exact paths, not regexes, and still honours `testPathIgnorePatterns`. A staged file under `tests/replicas`, `tests/broker` or `tests/storage` is therefore dropped. `--passWithNoTests` lets that empty run pass. Those suites need their own config and real services, so they are not run here.
- Documented at `docs/reference/package-scripts.md#test-scripts`.
