---
source: tests/unit/scripts/tool.test.ts
source_sha256: 77340a71604ebcea57cd1c741470fcbd72caa84dd904902fc193df26e70a0d81
context_sha256: c480a5bf8daab59c7b31df93a0282ba8f7924be374d95cb3eb3dfcc21e4e206c
generated_at: 2026-12-14T09:33:30.544708+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/tool.test.ts

## Purpose
Unit tests for the `npm run tool` dispatcher (`scripts/tool.ts`), exercised through its real entry point. The script does its work on import, so each test loads it fresh. The tests cover three things: what the bare call lists, what arguments a tool receives, and how an unknown name or a stray `--` is rejected. The real tools are replaced by a recording stand-in.

## Key elements
- `mockToolArguments`: a `jest.fn` that records `process.argv.slice(2)` each time the stand-in tool is imported.
- `jest.mock('../../../scripts/ops/check-config', ...)`: the stand-in for the `config:check` tool. It uses an inline factory because `jest.mock` is hoisted above the consts.
- `runTool(...args)`: sets `process.argv` to `['node', 'scripts/tool.ts', ...args]`. It then imports the script inside `jest.isolateModulesAsync`, so every call is a fresh load.
- `beforeEach` / `afterEach`: `beforeEach` resets the recorder and silences `console.log` and `console.error`. It also stubs `process.exit` so it never really exits. `afterEach` restores `process.argv` and all spies.
- Test cases:
  - A bare call lists each tool (`reencrypt`, `config:check`, `db:cache:clear`, `scenario:tls`) with the first line of its file header. The listing is one header line plus four tool lines, and there is no exit.
  - A tool whose file does not exist (`fs.existsSync` mocked for `generate-seed-images`) is left off the list, so `scenario:images` is absent.
  - The tool receives its own arguments without the tool name.
  - A bare `--` after the name exits with code 1 and prints "Drop the extra --". The tool is not run.
  - An unknown name exits with code 1 and prints `Unknown tool "…". Known:` followed by the list. The tool is not run.

## Relationships
- `scripts/tool.ts`: the module under test. It is imported dynamically on each run, and its console output and exit requests are observed through spies.
- `tests/support/eventually.ts`: provides `eventually` (imported as `@tests/eventually`). The test uses it to wait until the stand-in tool has been imported before asserting on the arguments.
- `scripts/ops/check-config`: mocked, not a listed neighbor. It stands in for a real tool.

## Notes
- The "tool lists" test asserts exactly four tool lines. The inline comment says a wrong path in the tool map would otherwise drop a line with no other symptom.
- The listing description comes from the first line of each tool's file header, e.g. `config:check` shows "Judge the environment and exit". Header text changes can therefore break the listing test.
- `process.exit` is stubbed to return, so after the dispatcher "exits" the test continues. That is why the tests assert on `mockExit` and `mockToolArguments` rather than on process termination.
- The `@see` doc reference is `docs/reference/package-scripts.md#tools`.
