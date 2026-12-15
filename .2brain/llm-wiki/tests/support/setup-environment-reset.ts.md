---
source: tests/support/setup-environment-reset.ts
source_sha256: 84881e9c86e2bb53727305b504e8a669dec7e5b1eda7181b0547aea921bb916c
context_sha256: 2b4ef899e5d282f194775661bec528362e2b49675f86e3224d6a575284e15d0b
generated_at: 2026-12-14T13:31:00.618559+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup-environment-reset.ts

## Purpose
A per-test-file Jest bootstrap that makes sure every test case starts with the environment overrides its file began with. An override left in place would leak into later cases, and the case that fails would not be the one that set it. Resetting automatically after each case means a test cannot forget to restore.

## Key elements
- **Top-level `markEnvironmentOverrides()` call**: runs once when the setup file loads and snapshots whatever overrides are already in place (including the file sandbox's directories). That snapshot is the baseline every case is reset to.
- **`afterEach` hook**: runs after every case in the file, whichever `describe` it sits in. It calls `resetEnvironmentOverrides()` and then `restoreProcessEnvironment()`.

The file has no exports.

## Relationships
- `src/infrastructure/config/store.ts`: provides `markEnvironmentOverrides` (take the snapshot) and `resetEnvironmentOverrides` (return to it).
- `tests/support/environment.ts`: provides `restoreProcessEnvironment`, called after the config-store reset on each `afterEach`.

## Notes
- Register it as a `setupFilesAfterEnv` entry, **after** `setup-file-sandbox.ts` (per the file header), so the sandbox's overrides are already in place when the snapshot is taken. In the wrong order, they would not be part of the marked baseline. This file does not import the sandbox.
- Reset happens only after each case. Overrides set in a case are undone by the hook, but overrides set before the mark, at module load, become the baseline.
