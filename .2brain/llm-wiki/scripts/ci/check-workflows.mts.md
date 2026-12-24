---
source: scripts/ci/check-workflows.mts
source_sha256: cf7cf4578ca3f2878dfcd35a7ef73bdb4ea281d8a0fe9e2f289c3f520f02ebd3
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T04:15:05.293902+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ci/check-workflows.mts

## Purpose
A CI check, run with `npm run check:workflows`. It parses every GitHub Actions workflow and composite action with GitHub's own parser (`@actions/workflow-parser`). It also enforces one Dependabot rule that no parser or schema covers. Some YAML is valid but is not a valid workflow, for example an expression that names a context the place doesn't have, or a misspelt key. GitHub only rejects that after the push, and this script rejects it in the commit check instead.

## Key elements
- `GITHUB_DIR`: the `.github` folder to check. It defaults to the repo's own and can be overridden by the first CLI argument, which the test uses.
- `trace`: a `NoOperationTraceWriter`, because the parser requires a trace writer.
- `load(relative)`: reads a file under `.github` and returns `{ name, content }`. The name is the repo-relative path, such as `.github/...`.
- `actions`: the `action.yml` of every folder in `.github/actions`.
- `workflows`: every `.yml` file in `.github/workflows`.
- `dependabot`: `.github/dependabot.yml`, parsed with `yaml` and validated with `zod` down to the `updates` array.
- `misplaced`: lists `updates` entries that have both `multi-ecosystem-group` and `commit-message`. GitHub rejects the whole file in that case, because only the group itself may set `commit-message`.
- `problems`: combines the error messages from `parseAction` and `parseWorkflow` with the `misplaced` messages.

## Relationships
It has no graph neighbors, so it has no dependencies on other files in the repo's dependency graph. It depends only on external packages (`@actions/workflow-parser`, `yaml`, `zod`) and Node built-ins. At runtime it reads files from the repo's `.github` directory, but it does not import them.

## Notes
- The file is `.mts` rather than `.ts` because the parser is ES-module only, and this repo's `.ts` files run as CommonJS.
- It prints a count of parsed workflows and actions. It sets `process.exitCode = 1` if either count is zero (the sweep read nothing) or if any problem was found. Problems are printed to stderr, one per line.
- Every entry in `.github/actions` is assumed to be a folder containing `action.yml`. Otherwise `readFileSync` throws.
- Only files ending in `.yml` are picked up from `workflows`, so `.yaml` files are skipped.
