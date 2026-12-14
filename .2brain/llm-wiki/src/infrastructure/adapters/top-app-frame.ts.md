---
source: src/infrastructure/adapters/top-app-frame.ts
source_sha256: 012c42b689767c23c258a4fe0eadefd009c24a0c1b6e10279c4bf82353ec8e86
context_sha256: 6f32000b3fdbcdf89bca3e311d0e0f78f967c5d05e289bb1ce86a78d02eb4d8c
generated_at: 2026-12-14T07:46:27.384892+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/top-app-frame.ts

## Purpose
Extracts the first stack frame that belongs to the repository's own code and returns it as a small structured object (file, line, function). Production log lines carry no stack, and the first line of a stack repeats the unmasked message. The top app frame names no data, yet it answers which line failed when a 500 occurs.

## Key elements
- `AppFrame` (interface): `filepath` (relative to the repo root), `lineno` (1-based), and optional `function`. The function name is absent for anonymous frames and is never made up.
- `FRAME` (private regex): matches one V8 frame line, either `at name (file:line:col)` or `at file:line:col`.
- `topAppFrame(stack, root = process.cwd())`: walks the stack line by line and returns the first frame inside `root` and outside `node_modules`. It returns `undefined` if none is found or `stack` is `undefined`.

## Relationships
- `logger.ts`: the module header explains that production log lines carry no stack, and this file supplies the one-line replacement. It also says to use relative imports only, because `logger.ts` is on jest's `globalSetup` import chain.
- `tracer.ts`: no direct interaction is visible in this file.
- `tests/unit/infrastructure/adapters/top-app-frame.test.ts`: the unit test for this module.

## Notes
- Skipped frames:
  - `node:` internals, because they are not absolute paths.
  - Files outside `root`, including paths that resolve to `..` or start with `..` plus the path separator.
  - Any path with a `node_modules` segment.
  - Lines that are not frames.
- `file://` prefixes (ESM frames) are stripped before the path is made relative.
- A leading `async ` is removed from the function name.
- `root` defaults to the working directory, which is where production runs `src/main.ts`.
- Further documentation: `docs/operate/winston.md#what-an-error-log-looks-like`.
