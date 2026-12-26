---
source: scripts/ci/check-workflows.mts
source_sha256: cf7cf4578ca3f2878dfcd35a7ef73bdb4ea281d8a0fe9e2f289c3f520f02ebd3
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:29:26.625254+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ci/check-workflows.mts

## Purpose
A CI check, run with `npm run check:workflows`, that parses every GitHub Actions workflow and composite action with GitHub's own parser (`@actions/workflow-parser`). It also enforces one Dependabot rule that no parser or schema covers. YAML can be valid but still not be a valid workflow, for example an expression that uses a context the place doesn't have, or a misspelt key. GitHub only reports that after the push, and this script reports it in the commit check instead.

## Key elements
- `GITHUB_DIR`: the `.github` folder. It is the first CLI argument if one is given, otherwise the repository's `.github` folder, found relative to the script's own location. The comment says the test passes its own folder this way.
- `trace`: a `NoOperationTraceWriter`, because the parser requires a trace writer and this script doesn't need its output.
- `load(relative)`: reads a `.github`-relative file and returns `{ name, content }`, with `name` set to `.github/<relative>`.
- `actions`: `actions/<folder>/action.yml` for every folder under `.github/actions`.
- `workflows`: every `.yml` file under `.github/workflows`.
- `dependabot`: `dependabot.yml`, parsed with `yaml` and validated with `zod` as an object with an `updates` array.
- `misplaced`: messages for `updates` entries that have both `multi-ecosystem-group` and `commit-message`. GitHub rejects the whole file in that case, and only the group itself may set `commit-message`.
- `problems`: all parser errors from `parseAction` and `parseWorkflow` (`context.errors.getErrors()`), plus the `misplaced` messages.
- Output: prints a count of parsed workflows and actions. It prints the problems to stderr and sets `process.exitCode = 1` if there are any.

## Relationships
The file has no graph neighbors. It is a standalone script. Its only dependencies are `node:fs`, `node:path` and the external packages `@actions/workflow-parser`, `yaml` and `zod`. It reads files from the `.github` directory at runtime.

## Notes
- The file is `.mts`, not `.ts`, because the parser is ES-module only and the repo's `.ts` files run as CommonJS.
- It fails if no workflows or no actions are found, so the sweep can't pass by reading nothing.
- Every folder under `.github/actions` must contain an `action.yml`, or `readFileSync` throws. Files in `.github/workflows` that don't end in `.yml` are skipped.
- The script runs top to bottom on import, with no exported functions. It reports failure through the exit code rather than by throwing.
