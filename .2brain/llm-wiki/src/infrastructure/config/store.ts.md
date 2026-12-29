---
source: src/infrastructure/config/store.ts
source_sha256: d62104e72ebf6a06005afc8195f012b2dedc360a28b938e4ab03f5f0e4bfc973
context_sha256: d37d35bcb522f40842736d6eb2af97e98f19e6910e5fbea3fb942ca5cb1e6ace
generated_at: 2026-12-29T06:05:17.187541+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/store.ts

## Purpose
The single place the process environment is read and the single place it can be overridden. It freezes a snapshot of `process.env` on first read, layers overrides on top, resolves `NODE_X_FILE` secret-file variables, and exposes the merged result to config slices. State is kept on `globalThis` under a `Symbol.for` key, so a `jest.resetModules()` re-import sees the same state.

## Key elements
- `Environment` / `EnvironmentOverrides`: readonly maps of name to `string | undefined`. For overrides, `undefined` means "unset this variable".
- `currentEnvironment()`: returns the frozen merged environment (snapshot, then overrides, then secret-file resolution). It caches the result and returns the same object until the version changes.
- `environmentVersion()`: a counter that changes whenever the effective environment would change. Slices use it to tell when their parsed copy is stale.
- `refreshEnvironment()`: drops the snapshot so it is retaken from `process.env` on the next read, and bumps the version. It is meant for loading `.env`.
- `overrideEnvironment(entries)`: applies overrides and returns an undo function. The undo restores each named variable's previous override state, distinguishing "no override" from "overridden to unset".
- `installEnvironment(entries)`: the same as `overrideEnvironment`, but permanent. It is the entry point for `createApp({ env })`.
- `markEnvironmentOverrides()`: saves the current overrides as the reset target.
- `resetEnvironmentOverrides()`: restores the overrides to the last mark. With no mark, it restores the snapshot alone.

## Relationships
- Imports `resolveSecretFiles` from `./secret-files`, which turns `NODE_X_FILE` into `NODE_X` inside `currentEnvironment()`.
- The header names `defineConfig` slices as the consumers of `currentEnvironment`. That points to `define.ts` and the related config files (`fields.ts`, `dotenv.ts`, `adapters/config.ts`). Their code isn't shown here.
- `dotenv.ts` is the likely caller of `refreshEnvironment`, since the file's docs name `.env` loading as its use.
- `createApp({ env })` calls `installEnvironment`. The header attributes this to `src/app.ts`.
- Test helpers use the override, mark and reset functions, according to the header.
- Other neighbors (account services, session config, operator identity, the CI watchdog script and several tests) are in the dependency graph. This file's code doesn't show how they use it.

## Notes
- The snapshot is taken once. Changes to `process.env` after the first read aren't seen until `refreshEnvironment()` is called.
- Secret files are resolved after overrides, so an override can point at a secret file. The resolved values are never written back to `process.env`.
- `resetEnvironmentOverrides` clears and refills the same `Map` in place, so undo functions handed out earlier remain valid.
- `installEnvironment` has no undo.
- Every mutation bumps `version`, which invalidates the cached merged environment.
- Docs: `docs/operate/configuration.md#read-once-override-on-top`.
