---
source: src/infrastructure/config/store.ts
source_sha256: d62104e72ebf6a06005afc8195f012b2dedc360a28b938e4ab03f5f0e4bfc973
context_sha256: 032c6877dd33503c0a2d7974b0eade3356b517b9d6fe57d6db77ae7d5b203f2b
generated_at: 2026-12-29T05:17:29.445453+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/store.ts

## Purpose
The single place where the process environment is read and the single place it can be overridden. It freezes a snapshot of `process.env` on first read, layers overrides on top, resolves `NODE_X_FILE` secret-file variables into `NODE_X`, and exposes the merged result. State is kept on `globalThis`, so a `jest.resetModules()` re-import sees the same store.

## Key elements
- `Environment` / `EnvironmentOverrides` — types for a readonly name-to-value map. In overrides, `undefined` means "unset this variable".
- `currentEnvironment()` — returns the frozen snapshot plus overrides, with secret files resolved. The result is cached and the same object is returned until the version changes.
- `environmentVersion()` — a counter that changes whenever `currentEnvironment()` would return different values. Slices use it to tell when their parsed copy is stale.
- `refreshEnvironment()` — drops the snapshot so the next read takes `process.env` again, and bumps the version. It is meant for loading `.env`.
- `overrideEnvironment(entries)` — sets overrides and returns an undo function. The undo restores each name's previous override state.
- `installEnvironment(entries)` — applies overrides permanently, with no undo. It is the entry point behind `createApp({ env })`.
- `markEnvironmentOverrides()` — records the current overrides as the reset target.
- `resetEnvironmentOverrides()` — restores the overrides to the last mark, or to none if nothing was marked.

## Relationships
- Imports `resolveSecretFiles` from `secret-files.ts`, which `currentEnvironment()` applies after merging overrides.
- Per the module docs, slices built with `defineConfig` (`define.ts`) read from `currentEnvironment()` and use `environmentVersion()` to invalidate their cache.
- The module docs say `createApp({ env })` installs overrides through `installEnvironment` (`src/app.ts`). The test helpers in `tests/support/*` (e.g. `environment.ts`, `setup-environment-reset.ts`) are the likely users of the override, mark and reset functions.
- `dotenv.ts` is the likely caller of `refreshEnvironment()`, since the docs name `.env` loading as its use.
- `tests/unit/infrastructure/config/store.test.ts` and `secret-files.test.ts` cover this area.

## Notes
- The snapshot is taken once. Changes to `process.env` after the first read are not seen unless `refreshEnvironment()` is called.
- Resolved secret-file values live only in the merged environment and are never written back to `process.env`. Because resolution runs after the overrides, an override can point at a secret file.
- Undo functions record "no override" and "overridden to unset" separately, so each is restored correctly.
- `resetEnvironmentOverrides()` empties and refills the same `Map` in place, so undo functions handed out earlier remain valid.
- The state key is `Symbol.for('boilerplate-node-backend.config.store')`, which is shared by every module instance.
