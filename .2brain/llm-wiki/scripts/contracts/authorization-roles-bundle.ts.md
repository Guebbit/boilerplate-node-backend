---
source: scripts/contracts/authorization-roles-bundle.ts
source_sha256: eb853e03fb677c2fef67f303e72d14e7c594ee4569b56a331e1fb7d81bc54471
context_sha256: eb95a94d65078dd09739c852b9000f4088cb2e971e810d58799f11c4c4b49fff
generated_at: 2026-12-14T07:09:38.397120+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/authorization-roles-bundle.ts

## Purpose
A `tsx` script that produces `shared/rules/authorization-roles.generated.yaml`. The file is assembled from a root file plus one fragment per module, and it is regenerated with `npm run regenerate`. Each module keeps its own roles, grants and wording in its own `authorization-roles.yaml`, so they disappear when the module is deleted. The committed output is read at boot by every backend, including the PHP twin.

## Key elements
- `OUTPUT_FILE`: the path `shared/rules/authorization-roles.generated.yaml`, built from `REPO_ROOT`.
- Top-level `writeOrCheck(...)` call: the script's only action. It passes the output path, the assembled YAML, the label `'its fragments'` and the regenerate command `'npm run regenerate'`.
- `assembleAuthorizationRoles({ rootFile, modulesRoot })`: called with `shared/rules/authorization-roles.root.yaml` as the root file and `MODULES_ROOT` as the module root, so it can pick up the per-module fragments.

## Relationships
- `./authorization-roles-assembly`: supplies `assembleAuthorizationRoles`, which builds the content. The file header calls it "the proof" that fragments don't outlive their module.
- `./generated-file`: supplies `writeOrCheck`. It either writes the output or, under `--check`, compares it to the committed file and fails if it is stale.
- `../modules-on-disk`: supplies `REPO_ROOT` and `MODULES_ROOT`.

## Notes
- It is deliberately kept out of `bundle-registry.ts`, for the same reason as `./authorization-bundle`: the PHP twin also reads this file.
- `--check` is how staleness of the committed file is asserted.
- The script runs on import, because the work happens at the top level and nothing is exported.
- The header points to `scripts/contracts/fragments.ts#the-seven-bundles` and `docs/understand/authorization-model.md#a-module-adds-to-the-roles`.
