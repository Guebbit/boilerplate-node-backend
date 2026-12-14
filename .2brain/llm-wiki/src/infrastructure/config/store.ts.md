---
source: src/infrastructure/config/store.ts
source_sha256: d62104e72ebf6a06005afc8195f012b2dedc360a28b938e4ab03f5f0e4bfc973
context_sha256: f209020654673790fe72ad31e3585069ce10f001f6be1ed254c73dc27a88d087
generated_at: 2026-12-14T07:48:56.767388+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/store.ts

## Purpose
The single place the process environment is read and the single place it can be overridden. It snapshots `process.env` once on first read, layers overrides on top, resolves `NODE_X_FILE` secret-file variables into `NODE_X`, and caches the merged result. State is kept on `globalThis`, so a `jest.resetModules()` re-import still sees the same store.

## Key elements
- `Environment` / `EnvironmentOverrides` — readonly name-to-value record types. In overrides, `undefined` means "unset this variable".
- `currentEnvironment()` — returns the frozen merged environment (snapshot + overrides, then secret-file resolution). The same object is returned until the version changes.
- `environmentVersion()` — a counter that changes whenever the effective values could differ. Slices use it to know their parsed copy is stale.
- `refreshEnvironment()` — discards the snapshot so the next read re-takes `process.env`, and bumps the version. Meant for `.env` loading.
- `overrideEnvironment(entries)` — sets overrides and returns an undo function that restores each named variable's prior override state.
- `installEnvironment(entries)` — same layer as `overrideEnvironment`, but the undo is discarded. This is the door for `createApp({ env })`.
- `markEnvironmentOverrides()` — records the current overrides as the reset target.
- `resetEnvironmentOverrides()` — restores the overrides to the last mark, or to none if never marked.

## Relationships
- Imports `resolveSecretFiles` from `./secret-files` and calls it each time the merge is rebuilt.
- Per the module doc, slices built with `defineConfig` (`define.ts`) read from `currentEnvironment`, and the rest of the code asks a slice rather than the store.
- Per the module doc, `createApp({ env })` (`src/app.ts`) installs overrides through `installEnvironment`, and the test helpers set an override for a body and then restore it.
- `dotenv.ts` is the path that changes the process environment after startup, and the code points to `refreshEnvironment` for that case.

## Notes
- Later changes to `process.env` are invisible unless `refreshEnvironment()` is called.
- Resolved secret-file values live only in the merged object and are never written back to `process.env`. Secret files are resolved after overrides, so an override can name a secret file.
- The undo from `overrideEnvironment` distinguishes "no override" from "overridden to `undefined`", and restores per name.
- `resetEnvironmentOverrides` refills the existing `Map` in place, so undo functions handed out earlier remain valid.
- `installEnvironment` has no way back, because an app has no "afterwards".
- The file's `@see` points to `docs/operate/configuration.md#read-once-override-on-top`.
