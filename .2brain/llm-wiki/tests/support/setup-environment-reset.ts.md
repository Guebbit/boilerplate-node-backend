---
source: tests/support/setup-environment-reset.ts
source_sha256: 84881e9c86e2bb53727305b504e8a669dec7e5b1eda7181b0547aea921bb916c
context_sha256: 2b4ef899e5d282f194775661bec528362e2b49675f86e3224d6a575284e15d0b
generated_at: 2026-12-14T08:50:49.474619+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup-environment-reset.ts

## Purpose
A per-test-file Jest bootstrap that makes sure every test case starts with the environment overrides its file began with. An override left in place would leak into later cases, and the case that fails would not be the one that set it. Resetting automatically after each case means a test cannot forget to restore the environment.

## Key elements
- `markEnvironmentOverrides()` call (top level): snapshots whatever overrides are in place when the file loads, which becomes the starting point every case is reset to.
- `afterEach` hook: runs after every case in the file, in any `describe`. It calls `resetEnvironmentOverrides()` and then `restoreProcessEnvironment()`.

## Relationships
- `src/infrastructure/config/store.ts`: provides `markEnvironmentOverrides` (take the snapshot) and `resetEnvironmentOverrides` (return to it).
- `tests/support/environment.ts`: provides `restoreProcessEnvironment`, called after each case alongside the config store reset.

## Notes
- It is a `setupFilesAfterEnv` entry and must be listed **after** `setup-file-sandbox.ts`. That way the sandbox's directory overrides are already in place and become part of the marked starting point.
- The file exports nothing. Its effect comes from the top-level mark call and the registered `afterEach`.
