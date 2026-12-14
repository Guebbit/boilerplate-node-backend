---
source: scripts/contracts/cookies-bundle.ts
source_sha256: 7c4baa4261a33bd308810ab650dc6797c8318d793d48380408efbb542364fc5f
context_sha256: 16cfacb235167f2829700d8ea806a81cac8eb58887f436c2823746598c329c4b
generated_at: 2026-12-14T07:10:19.358769+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/cookies-bundle.ts

## Purpose
A `tsx` script that generates `shared/rules/cookies.generated.yaml` from a root file (`shared/rules/cookies.root.yaml`) plus one per-module cookies fragment. Each module declares the cookies it sets in its own fragment, so a cookie row disappears along with its module. It is run via `npm run regenerate`, and with `--check` it asserts that the committed file is not stale.

## Key elements
- `OUTPUT_FILE` (private const): path to `shared/rules/cookies.generated.yaml`, under `REPO_ROOT`. This is the committed file that every backend reads at boot and that the frontend's privacy table walks.
- Top-level `writeOrCheck(...)` call: the script's only action. It passes the output path and the result of `assembleCookies({ rootFile, modulesRoot })`. The remaining arguments are the label `'its fragments'` and the regenerate command `'npm run regenerate'`.

## Relationships
- `./cookies-assembly`: supplies `assembleCookies`, which merges the root file with the module fragments. The header calls it "the proof" that fragments are the source of the rows.
- `./generated-file`: supplies `writeOrCheck`, which either writes the output or, under `--check`, compares against the committed file.
- `../modules-on-disk`: supplies `REPO_ROOT` and `MODULES_ROOT`, used to locate the output file, the root file, and the module tree.

## Notes
- This bundle is deliberately kept out of `bundle-registry.ts`, for the same reason as `./frontend-links-bundle`. The frontend and the PHP twin also read the generated file.
- The script has no exports and runs on import or execution (shebang `#!/usr/bin/env tsx`).
- The header references a "contract-fragmentation" doc, section "the-seven-bundles", for background.
