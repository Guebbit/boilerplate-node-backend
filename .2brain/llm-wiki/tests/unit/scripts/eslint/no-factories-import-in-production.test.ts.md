---
source: tests/unit/scripts/eslint/no-factories-import-in-production.test.ts
source_sha256: e0e068e8e99be3bd25dc2fc0fee82f0092b5fc1713616540021f086a3f2f0b10
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-19T06:38:26.956933+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/no-factories-import-in-production.test.ts

## Purpose
A Jest test that checks the `no-restricted-imports` block in `eslint.config.ts`, which forbids production code from importing a `factories.ts` builder. It runs the real `eslint` CLI against the real flat config. It doesn't use `ESLint#lintFiles`, because the Node API's config loader needs `jiti` to read `eslint.config.ts`, and `jiti` doesn't resolve inside a Jest worker. The same approach is used by `self-barrel-import.test.ts`.

## Key elements
- `ESLINT_BIN`: path to the `eslint` binary under `REPO_ROOT`'s `node_modules`.
- `PROBE_PATH`: a uniquely named probe file (`__factories-import-probe-<uuid>.ts`) under `src/modules/notes/`.
- `PROBE_RELATIVE`: the probe path relative to the repo root, which is how eslint reports it.
- `lintProbe()`: runs `eslint --format json --no-warn-ignored <probe>` with `execFile` and `cwd: REPO_ROOT`. It parses stdout and resolves with the first file's `messages`, or `[]` if there are none. It ignores the process error, because a lint finding makes eslint exit non-zero. It rejects only if the JSON fails to parse.
- The test case: writes `import * as factories from './factories';` to the probe file. It then asserts that at least one message has `ruleId === 'no-restricted-imports'`. The case name says this holds even for the module's own `factories.ts`.
- `afterEach`: removes the probe file with `rmSync(..., { force: true })`.

## Relationships
- Imports `REPO_ROOT` from `@tests/paths` (`tests/support/paths.ts`). It uses it to build the eslint binary path and the probe path, and as eslint's working directory.

## Notes
- The probe must be a real file under `src/modules/notes/`, written briefly and then deleted. `parserOptions.project` resolves against the physical TypeScript program, so a virtual file won't work.
- The UUID in the file name avoids collisions between concurrent runs.
- The test checks only that `no-restricted-imports` fires. It doesn't check the message text or the rule's options.
