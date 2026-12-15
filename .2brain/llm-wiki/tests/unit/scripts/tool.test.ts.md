---
source: tests/unit/scripts/tool.test.ts
source_sha256: 760b1f3db0be39ad7884bca5c268dca825b41cc58809479ff375ceda345c99d1
context_sha256: c480a5bf8daab59c7b31df93a0282ba8f7924be374d95cb3eb3dfcc21e4e206c
generated_at: 2026-12-14T14:18:43.273275+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/tool.test.ts

## Purpose
Unit tests for the `npm run tool` dispatcher (`scripts/tool.ts`), exercised through its real entry point. The script does its work on import, so each test loads it fresh. The tests cover three behaviors: what the bare call lists, which arguments a tool receives, and how an unknown tool name ends. The actual tools are replaced by a stand-in that records its arguments.

## Key elements
- `mockToolArguments`: a `jest.fn` that records `process.argv.slice(2)` each time the stand-in tool is imported.
- `jest.mock('../../../scripts/ops/check-config', ...)`: makes `config:check` the stand-in tool. It uses an inline factory because `jest.mock` is hoisted above the consts.
- `runTool(...args)`: sets `process.argv` to `['node', 'scripts/tool.ts', ...args]`. It then imports `scripts/tool` inside `jest.isolateModulesAsync`, so the script runs again on every call.
- `mockLog`, `mockError`, `mockExit`: silenced spies on `console.log`, `console.error` and `process.exit`, set up in `beforeEach`. The exit spy never really exits.
- `ORIGINAL_ARGV`: the saved `process.argv`, restored in `afterEach` along with `jest.restoreAllMocks()`.

Test cases:
- A bare call lists seven tools (`reencrypt`, `config:check`, `access:bootstrap`, `ops:reapply-erasures`, `refresh:breached-passwords`, `db:cache:clear`, `scenario:tls`). Each is listed with the first line of its file header, and the call does not exit.
- A tool whose file does not exist is left off the list. The test fakes `fs.existsSync` for `generate-seed-images`, so `scenario:images` disappears and `scenario:tls` stays.
- `config:check --dry-run --since 2026-01-01` passes the tool only `['--dry-run', '--since', '2026-01-01']`, without the tool name.
- A bare `--` after the name exits with code 1. The error message contains "Drop the extra --", and the tool is not run.
- An unknown name exits with code 1. The error is `Unknown tool "no-such-tool". Known: ...` and includes the tool list, and the tool is not run.

## Relationships
- `scripts/tool.ts`: the module under test. It is imported dynamically on each `runTool` call, and its console output, exit request and tool imports are what the tests observe.
- `scripts/ops/check-config`: mocked, so the dispatcher's import of it is observable. It is not listed as a graph neighbor.
- `tests/support/eventually.ts`: provides `eventually`, imported as `@tests/eventually`. The argument-passing test uses it to wait until the stand-in tool has been imported.

## Notes
- Expected tool count (7) is hard-coded. The test comment says a wrong path in the tool map would drop its line with no other symptom, so the count is what catches it.
- The "file is not there" test relies on the `generate-seed-images` filename appearing in the path for `scenario:images`.
- The `config:check` listing line is expected to match `Judge the environment and exit`, taken from that file's header.
- Spec reference: `docs/reference/package-scripts.md#tools`.
