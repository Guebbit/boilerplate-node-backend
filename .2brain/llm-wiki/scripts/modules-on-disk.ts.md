---
source: scripts/modules-on-disk.ts
source_sha256: d65a2046f2869acc55c00bccd34073a88980455085b9fa84ff24953966703d09
context_sha256: 835126f1320063edc70d8d1bdda338fa7113b1fa2c6c7787adeb8f4545bf3ee5
generated_at: 2026-12-29T05:08:00.852208+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/modules-on-disk.ts

## Purpose
Single place where build scripts ask where the repo and its modules live on disk. Any build step that needs "each module that ships X" (a contract fragment, a probe list, a descriptor) calls this file instead of walking `src/modules` its own way.

## Key elements
- `REPO_ROOT`: absolute path of the repo root, one level above `scripts/` (resolved from `__dirname`).
- `MODULES_ROOT`: the real `src/modules` directory under `REPO_ROOT`.
- `modulesWith(modulesRoot, file)`: returns the names of the module folders that contain the given file or folder (for example `openapi.yaml` or `tests`). It lists the immediate subdirectories of `modulesRoot`, keeps those where `<module>/<file>` exists, and returns the names sorted alphabetically.

## Relationships
The listed neighbors are the contract build scripts under `scripts/contracts/` (asyncapi, authorization, authorization-roles, cookies, frontend-links and client-collections bundles and assemblies, plus `build-bundles`, `bundle-registry` and `check-asyncapi-breaking`) and `scripts/audit/code-shape/scripts/generate-shallow-candidates.ts`. They are related to this file through the dependency graph. The file itself imports only `node:fs` and `node:path`, so it depends on none of them. The only code this file names is `orderSections`, which callers can use for a narrative order. Which neighbor uses which export isn't visible from this file.

## Notes
- `modulesWith` takes the modules root as a parameter rather than using `MODULES_ROOT`, so tests can point it at a scratch tree.
- Results are alphabetical. Callers that want a narrative order must pass them to `orderSections`.
- Only directories directly under the modules root count as modules. Files are skipped.
- The check is `existsSync`, so `file` can be either a file or a folder.
