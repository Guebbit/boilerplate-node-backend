---
source: src/app/development-doubles.ts
source_sha256: 8068f4f36e9a87d5aaca1b1d641c9a6936504460d521683fc02fb82b2ed01f52
context_sha256: 407d2f20f2279e622da94200b69c9f30488b037f715c1e317589b3252700883e
generated_at: 2026-12-14T07:36:02.944011+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/development-doubles.ts

## Purpose
Provides the single runtime entry point from `src/` into `scenarios/`. When a process runs with `NODE_ENV=development`, it loads the development doubles at boot, so no per-script `--import` is needed. It uses a runtime `import()` because the production image has no `scenarios/` directory. A static import would break the build and the `src-cannot-reach-scenarios` rule.

## Key elements
- `DEVELOPMENT_DOUBLES_PATH` – the literal `'scenarios/support/development-doubles.ts'`, relative to the working directory (the same rule `dotenv` uses for `.env`).
- `loadDevelopmentDoubles()` – returns `Promise<void>`.
  - If `nodeEnvironment()` is not `'development'`, it resolves immediately and registers nothing.
  - In development, it checks with `access()` that `process.cwd()/DEVELOPMENT_DOUBLES_PATH` exists, then dynamically `import()`s it.
  - If the file is missing, it throws an `Error` saying the image has no `scenarios/` and that production should run with `NODE_ENV=production`.

## Relationships
- `src/infrastructure/runtime/config.ts` – supplies `nodeEnvironment()`, which decides whether anything loads.
- `src/main.ts` and `scripts/run-script.ts` – the documented callers. The header says nothing else calls it.
- `tests/unit/app/development-doubles.test.ts` – asserts that `DEVELOPMENT_DOUBLES_PATH` still names a real file.
- `tests/unit/scripts/run-script.test.ts` – a test neighbor of the `run-script.ts` caller. The file shows no direct interaction.
- `scenarios/run-live.ts` and `src/worker.ts` – graph neighbors, but the file shows no direct interaction with either. The header says only `main.ts` and `run-script.ts` call this module.

## Notes
- The path is a literal on purpose. depcruise, knip and tsc cannot follow the computed `path.join(process.cwd(), ...)` used for the import, so the unit test guards the literal against drifting.
- Under jest, the doubles are registered by `tests/support/setup.ts`, not by this module. In production there are none to register.
- The dynamic import relies on tsx and ts-jest resolving a bare `.ts` path.
- Further background is in `docs/understand/modules.md`.
