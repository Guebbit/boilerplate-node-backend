---
source: scripts/ci/check-workflows.mts
source_sha256: 6f9fd0a2f254c042ed9b56159559e1874032f4d6ed9a179e4df760d409f92de1
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-19T04:25:36.976450+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ci/check-workflows.mts

## Purpose
A CI check script (run via `npm run check:workflows`) that parses every GitHub Actions workflow and composite action in the repo's `.github` folder using GitHub's own `@actions/workflow-parser`. It catches files that are valid YAML but invalid workflows, such as an expression using a context unavailable at that location or a misspelt key. GitHub would otherwise reject these only after the push. The script is `.mts` because the parser is ES-module only and the repo's `.ts` files run as CommonJS.

## Key elements
- `GITHUB_DIR`: the repository's `.github` directory, resolved relative to the script's own location.
- `trace`: a `NoOperationTraceWriter`, which satisfies the parser's trace-writer requirement and writes nothing.
- `load(relative)`: reads a file under `.github` and returns `{ name, content }`, with the name as `.github/<relative>`.
- `actions`: one entry per folder in `.github/actions`, loading that folder's `action.yml`.
- `workflows`: every `.yml` file in `.github/workflows`.
- `problems`: the error messages from `parseAction` on each action and `parseWorkflow` on each workflow, read from `context.errors.getErrors()`.
- Top-level reporting: prints `Parsed N workflows and M actions.`, then sets `process.exitCode = 1` in two cases:
  - No workflows or no actions were found. It reports "the sweep reads nothing".
  - Any parser problem exists. All messages are printed to stderr, one per line.

## Relationships
It has no graph neighbors. It depends on `node:fs`, `node:path`, and `@actions/workflow-parser` (including its `actions/index` entry point). At runtime it reads the action definition files under `.github/actions` and the `.yml` files under `.github/workflows`.

## Notes
- Everything runs at module top level, so there are no exports. It is meant to be executed directly (`#!/usr/bin/env tsx`).
- Every entry in `.github/actions` is assumed to be a folder containing `action.yml`. An entry without one makes `readFileSync` throw.
- Only `.yml` workflow files are checked, so `.yaml` files are skipped.
- It reports failure through the exit code rather than throwing, so all problems are printed in one run.
