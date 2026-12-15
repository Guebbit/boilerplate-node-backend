---
source: src/infrastructure/adapters/top-app-frame.ts
source_sha256: 012c42b689767c23c258a4fe0eadefd009c24a0c1b6e10279c4bf82353ec8e86
context_sha256: 6f32000b3fdbcdf89bca3e311d0e0f78f967c5d05e289bb1ce86a78d02eb4d8c
generated_at: 2026-12-14T10:37:11.775871+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/top-app-frame.ts

## Purpose
Extracts the first stack frame that belongs to the repository's own code from an `Error` stack string, and returns it as a small structured object. Production log lines carry no stack (it exposes paths and dependency internals), and the first stack line repeats the unmasked message. The top app frame names no data but still answers which line failed.

## Key elements
- `AppFrame` (interface): `filepath` (relative to the repo root), `lineno` (1-based), and optional `function`. `function` is omitted for anonymous frames and is never made up.
- `FRAME` (private regex): matches one V8 frame line, either `at name (file:line:col)` or `at file:line:col`.
- `topAppFrame(stack, root = process.cwd())`: scans the stack line by line and returns the first frame inside `root` and outside `node_modules`. It returns `undefined` if `stack` is undefined or no frame qualifies.

## Relationships
- `logger.ts`: the module comment says production logs carry no stack, and this file supplies the one-line replacement. The comment does not say how `logger.ts` calls it.
- `logger.ts` is on jest's `globalSetup` import chain, so this file uses relative imports only. It imports only `node:path`.
- `tracer.ts`: listed as a graph neighbor, but the file shows no direct interaction.
- `tests/unit/infrastructure/adapters/top-app-frame.test.ts`: the unit tests for this module.

## Notes
- Skipped frames:
  - lines that are not frames
  - `node:` internals, because they are not absolute paths
  - files outside `root`
  - any path with a `node_modules` segment
- `file://` prefixes (ESM frames) are stripped before the path is resolved.
- A leading `async ` is removed from the function name.
- `root` defaults to the working directory, where production runs `src/main.ts`.
- Format details are documented in `docs/operate/winston.md#what-an-error-log-looks-like`.
