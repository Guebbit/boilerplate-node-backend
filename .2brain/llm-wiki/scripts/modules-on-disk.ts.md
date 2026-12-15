---
source: scripts/modules-on-disk.ts
source_sha256: d65a2046f2869acc55c00bccd34073a88980455085b9fa84ff24953966703d09
context_sha256: 2655b778b67d24cd46d2e305081f0628abe470082303277d30058014152edd77
generated_at: 2026-12-14T10:09:24.827643+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/modules-on-disk.ts

## Purpose
Single source of truth for where the repo and its modules live on disk. Build scripts that need "each module that ships X" (a contract fragment, a probe list, a descriptor) call this instead of walking `src/modules` themselves.

## Key elements
- `REPO_ROOT`: absolute path to the repo root, one level above `scripts/` (resolved from `__dirname`).
- `MODULES_ROOT`: the real `src/modules` directory, `REPO_ROOT/src/modules`.
- `modulesWith(modulesRoot, file)`: lists the immediate subdirectories of `modulesRoot` that contain `file` (a file or folder path relative to the module, e.g. `openapi.yaml`, `tests`). It returns the module names sorted alphabetically.

## Relationships
The listed neighbors, mostly under `scripts/contracts/` (alert rules, authorization, AsyncAPI bundles, cookies, the bundle registry, and so on), depend on this file through the dependency graph. They use it to find which modules carry the files they assemble into bundles. `scripts/audit/code-shape/scripts/generate-shallow-candidates.ts` and `scenarios/rate-limits.ts` are also dependents. This file imports nothing from the repo; it uses only `node:fs` and `node:path`.

## Notes
- `modulesWith` takes the modules root as a parameter rather than using `MODULES_ROOT`, so tests can point it at a scratch tree.
- Output is alphabetical. The doc comment says callers that want a narrative order should pass the result to `orderSections`, which is not defined in this file.
- Only directories directly under the root count as modules. Existence is checked with `existsSync`, so it does not distinguish files from folders.
- `toSorted()` needs a Node version that supports it (Node 20+).
