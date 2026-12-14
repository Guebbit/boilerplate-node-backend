---
source: tests/unit/scripts/eslint/no-factories-import-in-production.test.ts
source_sha256: e0e068e8e99be3bd25dc2fc0fee82f0092b5fc1713616540021f086a3f2f0b10
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T09:27:01.335689+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/no-factories-import-in-production.test.ts

## Purpose
A Jest test that checks the repo's real `eslint.config.ts` blocks production code from importing a `factories.ts` builder via the `no-restricted-imports` rule. It runs the actual `eslint` CLI against a temporary probe file instead of using `ESLint#lintFiles`. The Node API's config loader needs `jiti` to read `eslint.config.ts`, and `jiti` does not resolve inside a Jest worker.

## Key elements
- `ESLINT_BIN`: path to the `eslint` executable (`.bin/eslint` inside `node_modules`) under `REPO_ROOT`.
- `PROBE_PATH`: a uniquely named file (`__factories-import-probe-<uuid>.ts`) under `src/modules/notes/`.
- `PROBE_RELATIVE`: the probe path relative to the repo root, which is how eslint reports it.
- `lintProbe()`: runs `eslint --format json --no-warn-ignored` on the probe with `cwd` set to `REPO_ROOT`. It parses stdout and resolves with the first file's `messages`, or `[]` if there are none. A non-zero exit is ignored because a finding is the expected outcome. Only a failure to parse eslint's JSON rejects the promise.
- The `describe` block has one test:
  - It writes a probe containing `import * as factories from './factories';`.
  - It asserts that at least one message has `ruleId === 'no-restricted-imports'`.
  - This covers even the module's own `factories.ts`.
  - An `afterEach` deletes the probe with `rmSync(..., { force: true })`.

## Relationships
- `tests/support/paths.ts`: supplies `REPO_ROOT` (imported as `@tests/paths`). It anchors the eslint binary, the probe location and the eslint working directory.

## Notes
- The probe must be a real file under `src/modules/notes/`. `parserOptions.project` resolves against the physical TypeScript program, so a virtual file would not work.
- The UUID in the file name avoids collisions with other runs. If the process is killed before `afterEach` runs, a stray probe file may be left in `src/modules/notes/`.
- The header comment says this approach mirrors `self-barrel-import.test.ts`, which shells out to the `eslint` binary for the same reason.
