---
source: tests/unit/scripts/eslint/self-barrel-import.test.ts
source_sha256: 074bdf077dc83044570279f647f7d56d7d5298ffa14211d36d1bf5e7c6aa9e31
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T09:27:32.354646+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/self-barrel-import.test.ts

## Purpose
A liveness test for the `boundaries/dependencies` policy in the repo's ESLint flat config that forbids a module from importing its own barrel. It guards against a past bug where `checkInternals` was left unset, so same-module imports were silently skipped. A clean `npm run lint` looks the same whether the policy works or is dead, so this test checks the policy directly.

## Key elements
- `ESLINT_BIN`: path to the `eslint` binary under `node_modules` in `REPO_ROOT`.
- `PROBE_PATH`: a uniquely named (`randomUUID`) probe file, `src/modules/notes/__self-barrel-probe-<uuid>.ts`.
- `PROBE_RELATIVE`: the probe path relative to the repo root, which is how eslint reports it.
- `lintProbe()`: runs the real eslint CLI via `execFile` with `--format json --no-warn-ignored` on the probe. It parses stdout and returns the first file's `messages`, or `[]` if there are none. A non-zero exit is ignored, because a lint finding is the expected outcome. Only a failure to parse the JSON rejects.
- The test `'is refused by boundaries/dependencies, not silently allowed'` writes a probe that does `import { noteService } from '@modules/notes'`. It then asserts that at least one message has `ruleId === 'boundaries/dependencies'`.
- `afterEach` removes the probe file with `rmSync(..., { force: true })`.

## Relationships
- Imports `REPO_ROOT` from `tests/support/paths.ts` (via the `@tests/paths` alias). It uses it to locate the eslint binary, the probe file, and the working directory for the subprocess.

## Notes
- The test shells out to the eslint binary instead of using `ESLint#lintFiles`. The Node API's config loader needs `jiti` to read the TypeScript config, and `jiti` does not resolve inside a jest worker.
- The probe must be a real file on disk. `parserOptions.project` resolves against the physical TypeScript program, so a virtual path would fail to parse before the boundaries rule ran.
- The probe is written inside `src/modules/notes/` only for the duration of the run. The UUID in its name avoids collisions, and `afterEach` cleans it up.
