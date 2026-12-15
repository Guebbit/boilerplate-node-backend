---
source: tests/unit/scripts/eslint/self-barrel-import.test.ts
source_sha256: 074bdf077dc83044570279f647f7d56d7d5298ffa14211d36d1bf5e7c6aa9e31
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T14:12:55.333031+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/self-barrel-import.test.ts

## Purpose
A liveness probe for the "a module does not import its own barrel" `boundaries/dependencies` policy in the repo's flat ESLint config. It guards against the bug where `checkInternals` was left unset, so same-module edges were silently skipped. A clean `npm run lint` looks identical to a dead policy, so this test confirms the rule actually fires against the real config.

## Key elements
- `ESLINT_BIN` — path to the `eslint` executable in the installed dependencies, built from `REPO_ROOT`.
- `PROBE_PATH` — a uniquely named (`randomUUID()`) probe file under `src/modules/notes/`, named `__self-barrel-probe-<uuid>.ts`.
- `PROBE_RELATIVE` — the probe path relative to the repo root, as eslint reports it.
- `lintProbe()` — runs the real `eslint` CLI via `execFile` with `--format json --no-warn-ignored` on the probe. It parses stdout and resolves with the first file's `messages` (or `[]`). A non-zero exit is ignored, because a finding is the expected outcome. Only a JSON parse failure rejects.
- The single test, "is refused by boundaries/dependencies, not silently allowed" — writes a probe containing `import { noteService } from '@modules/notes';` and asserts that at least one message has `ruleId === 'boundaries/dependencies'`. An `afterEach` removes the probe with `rmSync(..., { force: true })`.

## Relationships
- Imports `REPO_ROOT` from `@tests/paths` (`tests/support/paths.ts`) to build the binary path, the probe path, and the `cwd` for the eslint subprocess.

## Notes
- It uses the CLI rather than `ESLint#lintFiles` because the Node API's config loader needs `jiti` to read the TypeScript ESLint config, and `jiti` does not resolve inside a jest worker.
- The probe has to be a real file inside `src/modules/notes/`. `parserOptions.project` resolves against the physical TypeScript program, so a virtual path would fail to parse before the boundaries rule ran.
- The probe file is created and removed around the single run. The UUID in its name avoids collisions, for example with parallel runs.
