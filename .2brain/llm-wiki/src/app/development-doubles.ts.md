---
source: src/app/development-doubles.ts
source_sha256: 8068f4f36e9a87d5aaca1b1d641c9a6936504460d521683fc02fb82b2ed01f52
context_sha256: 407d2f20f2279e622da94200b69c9f30488b037f715c1e317589b3252700883e
generated_at: 2026-12-14T10:26:14.562772+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/development-doubles.ts

## Purpose
Provides the single runtime entry point from `src/` into `scenarios/`. When a process boots with `NODE_ENV=development`, it loads the development doubles at startup, which replaces a per-script `--import`. It uses a runtime `import()` because the production image has no `scenarios/` directory. A static import would break the build and the `src-cannot-reach-scenarios` rule.

## Key elements
- `DEVELOPMENT_DOUBLES_PATH` is the literal `'scenarios/support/development-doubles.ts'`, relative to the working directory (the same rule `dotenv` uses for `.env`). It is written out as a literal because depcruise, knip and tsc cannot follow the computed path. A unit test asserts it still names a file.
- `loadDevelopmentDoubles()` returns `Promise<void>`.
  - If `nodeEnvironment()` is not `'development'`, it resolves immediately and registers nothing.
  - In development, it checks that `<cwd>/scenarios/support/development-doubles.ts` exists with `access`, then dynamically `import()`s it.
  - If the file is missing, it throws an `Error` saying the image has no `scenarios/` and that production should run with `NODE_ENV=production`.

## Relationships
- `src/infrastructure/runtime/config.ts` provides `nodeEnvironment()`, which decides whether anything is loaded.
- `src/main.ts` and `scripts/run-script.ts` are the documented callers. The header says nowhere else calls it.
- `tests/unit/app/development-doubles.test.ts` covers this module, including the check that `DEVELOPMENT_DOUBLES_PATH` points at a real file.
- `tests/unit/scripts/run-script.test.ts` tests the script runner that calls it.
- `scenarios/run-live.ts` and `src/worker.ts` are graph neighbors, but this file does not mention them.

## Notes
- Jest does not use this path. It registers its own doubles through `tests/support/setup.ts`.
- Dynamic `import()` of a computed path works because tsx and ts-jest both resolve a bare `.ts` path.
- The error means the production image was run with the wrong `NODE_ENV`.
- For wider module documentation, see `docs/understand/modules.md`.
