---
source: scripts/contracts/authorization-roles-bundle.ts
generated_at: 2026-12-14T09:59:08.875083+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/authorization-roles-bundle.ts

## Purpose
A `tsx` script that produces `shared/rules/authorization-roles.generated.yaml`, the committed roles file every backend reads at boot. It assembles that file from a root file plus one `authorization-roles.yaml` fragment per module, so a module's roles, grants and wording live with the module and disappear when it is deleted. It runs via `npm run regenerate`, and with `--check` it asserts the committed file is not stale.

## Key elements
- `OUTPUT_FILE`: path to `shared/rules/authorization-roles.generated.yaml`, built from `REPO_ROOT`.
- Top-level `writeOrCheck(...)` call: the only runtime action. It passes `OUTPUT_FILE` and the result of `assembleAuthorizationRoles(...)`. The label `'its fragments'` and the regenerate command `'npm run regenerate'` are passed as the remaining arguments.
- `assembleAuthorizationRoles` is called with `rootFile` (`shared/rules/authorization-roles.root.yaml`) and `modulesRoot` (`MODULES_ROOT`).

## Relationships
- `./authorization-roles-assembly`: supplies `assembleAuthorizationRoles`, which merges the root file and module fragments. The header calls it "the proof" that fragments never outlive their module.
- `./generated-file`: supplies `writeOrCheck`, which writes the output or, under `--check`, compares it to the committed file.
- `../modules-on-disk`: supplies `REPO_ROOT` and `MODULES_ROOT`, used to locate the root file, the output and the module fragments.

## Notes
- It is deliberately kept out of `bundle-registry.ts`, for the same reason as `./authorization-bundle`: the PHP twin also reads this file.
- The script has no exports, and importing it runs the write or check immediately.
- Related docs: `scripts/contracts/fragments.ts` (in place of the nonexistent `docs/build/contract-fragmentation.md`) and `docs/understand/authorization-model.md#a-module-adds-to-the-roles`.
