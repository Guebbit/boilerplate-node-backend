---
source: tests/unit/scripts/eslint/no-factories-import-in-production.test.ts
generated_at: 2026-12-14T14:12:20.604164+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/no-factories-import-in-production.test.ts

## Purpose
A Jest test that checks the repo's real `eslint.config.ts` blocks production code from importing a `factories.ts` builder via the `no-restricted-imports` rule. It runs the actual `eslint` CLI against a temporary probe file instead of using `ESLint#lintFiles`. The Node API's config loader needs `jiti` to read `eslint.config.ts`, and `jiti` does not resolve inside a Jest worker.

## Key elements
- `ESLINT_BIN`: path to the `eslint` binary, built as `node_modules/.bin/eslint` under `REPO_ROOT`.
- `PROBE_PATH`: a uniquely named file (`__factories-import-probe-<uuid>.ts`) in `src/modules/notes/`. It is a real file there because `parserOptions.project` resolves against the physical TypeScript program.
- `PROBE_RELATIVE`: the probe path relative to the repo root, as eslint reports it.
- `lintProbe()`: runs `eslint --format json --no-warn-ignored` on the probe through `execFile` with `cwd` set to `REPO_ROOT`. It resolves with the first result's `messages` array, or `[]` if there is none. A non-zero exit is ignored because findings are expected. Only a failure to parse eslint's JSON output rejects.
- Test case: writes `import * as factories from './factories';` to the probe file. It asserts that at least one message has `ruleId === 'no-restricted-imports'`, so the module's own `factories.ts` is refused too.
- `afterEach`: deletes the probe file with `rmSync(..., { force: true })`.

## Relationships
- `tests/support/paths.ts`: supplies `REPO_ROOT`, imported through the `@tests/paths` alias. It anchors the eslint binary path, the probe path, and the CLI working directory.

## Notes
- The test writes into `src/modules/notes/` for a short time. A crash before `afterEach` runs could leave a stray probe file behind.
- The test only checks that the rule fires, not the message text or the number of findings.
- The header says `self-barrel-import.test.ts` uses the same shell-out approach for the same reasons.
