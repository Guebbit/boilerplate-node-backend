---
source: scripts/contracts/cookies-bundle.ts
source_sha256: 7c4baa4261a33bd308810ab650dc6797c8318d793d48380408efbb542364fc5f
context_sha256: 16cfacb235167f2829700d8ea806a81cac8eb58887f436c2823746598c329c4b
generated_at: 2026-12-14T09:59:50.913351+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/cookies-bundle.ts

## Purpose
A `tsx` script that generates `shared/rules/cookies.generated.yaml` by combining a root file (`shared/rules/cookies.root.yaml`) with per-module cookie fragments (each module's own `cookies.yaml`). Declaring a cookie in the module that sets it means the row can't outlive that module. It runs via `npm run regenerate`, and with `--check` it asserts the committed file isn't stale.

## Key elements
- `OUTPUT_FILE` (module-private constant): path to `shared/rules/cookies.generated.yaml`, under `REPO_ROOT`. Per the source comment, every backend reads it at boot and the frontend's privacy table walks it.
- A top-level `writeOrCheck(...)` call that runs on import/execution. It passes the output path, the result of `assembleCookies({ rootFile, modulesRoot })`, the label `'its fragments'`, and the regenerate command `'npm run regenerate'`.

The file has no exports.

## Relationships
- `./cookies-assembly`: supplies `assembleCookies`, which builds the file contents from the root YAML and the module fragments. The header names it as the proof that fragments are correct.
- `./generated-file`: supplies `writeOrCheck`, which writes the output, or under `--check` compares it with the committed file. The label and the `npm run regenerate` hint are passed to it.
- `../modules-on-disk`: supplies `REPO_ROOT` and `MODULES_ROOT`, the base paths for the root file, the output file, and fragment discovery.

## Notes
- It is deliberately kept out of `bundle-registry.ts`, for the same reason as `./frontend-links-bundle`: the frontend and the PHP twin also read this file.
- The header's `@see` points to the "seven bundles" section of the contract-fragmentation doc, which lists this as one of the bundles.
- Don't edit `cookies.generated.yaml` by hand. Edit `cookies.root.yaml` or a module's `cookies.yaml`, then regenerate.
