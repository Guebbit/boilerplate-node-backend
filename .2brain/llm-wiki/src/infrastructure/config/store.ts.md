---
source: src/infrastructure/config/store.ts
source_sha256: d62104e72ebf6a06005afc8195f012b2dedc360a28b938e4ab03f5f0e4bfc973
context_sha256: 6bbc1e4d0bf0ce44b571e0f5da71221a76f950df360ace054e55cf6f160b5439
generated_at: 2026-12-14T10:39:46.875202+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/store.ts

## Purpose
The single place the process environment is read and the single place it can be overridden. It freezes a snapshot of `process.env` on first read, layers overrides on top, resolves `NODE_X_FILE` secret-file variables, and caches the merged result. State lives on `globalThis` (keyed by `Symbol.for`), so a `jest.resetModules()` re-import still sees the same store.

## Key elements
- `Environment` / `EnvironmentOverrides` — readonly name→value records; in overrides, `undefined` means "unset this variable".
- `currentEnvironment()` — returns the effective environment (snapshot + overrides, with secret files resolved). It returns the same frozen object until something changes.
- `environmentVersion()` — a counter that bumps on every change. Slices use it to tell when their parsed copy is stale.
- `refreshEnvironment()` — discards the snapshot so the next read re-takes `process.env`. Intended for `.env` loading.
- `overrideEnvironment(entries)` — sets overrides and returns an undo function that restores each named variable's previous override state.
- `installEnvironment(entries)` — same layer as `overrideEnvironment`, but permanent (no undo). This is the door for `createApp({ env })`.
- `markEnvironmentOverrides()` — records the current overrides as the reset target.
- `resetEnvironmentOverrides()` — restores overrides to the last mark, or to none if never marked.

## Relationships
- Imports `resolveSecretFiles` from `./secret-files` and applies it to the merged environment on each rebuild.
- Per its docs, slices built with `defineConfig` (`define.ts`) read from `currentEnvironment`, and `dotenv.ts` is the code path meant to call `refreshEnvironment`. Neither is visible in this file, so check them for the exact calls.
- Per its docs, `createApp({ env })` installs overrides through `installEnvironment`, and the test helpers use the override, mark and reset functions. The listed `scenarios/` files and `src/app.ts` are the likely consumers; this file does not show which functions each one uses.

## Notes
- The snapshot is taken once. Changes to `process.env` after the first read are invisible until `refreshEnvironment()` is called.
- "No override" and "overridden to `undefined`" are different states. An undo function restores per name, so it can delete the override or restore the `undefined` entry.
- Secret files are resolved after overrides are applied, so an override can name a secret file. Resolved values are never written back to `process.env`.
- `resetEnvironmentOverrides` clears and refills the same `Map` in place, because undo functions handed out earlier hold a reference to it.
- `installEnvironment` has no way back by design. Use `overrideEnvironment` when you need to undo.
