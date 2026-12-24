---
source: scripts/contracts/authorization-bundle.ts
source_sha256: 72786da2e941da936fdb6f3828fd6d8801d3bafe6fb2e01ca880dd34a7f889ca
context_sha256: 78313a35b7a30ccdf6f1a5a0e6d085c8bf9b643a0038ea9d88ecfb357d3415ce
generated_at: 2026-12-24T23:19:55.827531+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/authorization-bundle.ts

## Purpose
A runnable script (`tsx`, invoked via `npm run regenerate`) that builds `shared/authorization-keys.generated.yaml`. It assembles the file from one `authorization.yaml` fragment per module plus root and kernel residual files. It either writes the result or, under `--check`, verifies that the committed file isn't stale. Because each module's rules live in its own fragment, they disappear when the module is deleted.

## Key elements
- `OUTPUT_FILE`: `<REPO_ROOT>/shared/authorization-keys.generated.yaml`, the committed bundle every backend reads at boot.
- `PREFERRED_ORDER`: the section order of the original hand-written file (`products`, `cart`, `orders`, … `core`, `users`, … `observability`). It exists to keep a PHP port's diff small. It is a preference, not a registry.
- Top-level call: `writeOrCheck(OUTPUT_FILE, assembleAuthorizationKeys({...}), 'its fragments', 'npm run regenerate')`. The script runs on import and exports nothing.
- Inputs passed to `assembleAuthorizationKeys`:
  - `rootFile`: `shared/contracts/authorization-keys.root.yaml`, which holds everything no module owns.
  - `kernelFile`: `shared/contracts/authorization-keys.kernel.yaml`, which holds app-level rules and sets belonging to `core`.
  - `modulesRoot`: `MODULES_ROOT`.
  - `preferred`: `PREFERRED_ORDER`.

## Relationships
- `./authorization-assembly`: provides `assembleAuthorizationKeys`, which reads the fragments. It is also where the "reads only fragments that exist" guarantee is checked.
- `./generated-file`: provides `writeOrCheck`, which writes the file or compares it in `--check` mode.
- `../modules-on-disk`: provides `REPO_ROOT` and `MODULES_ROOT` for path resolution.

## Notes
- It is deliberately kept out of the bundle registry (`bundle-registry.ts`, mentioned only in comments). There, `shared` means the paired frontend holds a copy. This file is shared with a PHP twin in a repository this one can't access and has no pairing test for.
- Despite that, `--check` behaves like the registry's bundles and asserts that the committed file is not stale.
- Further docs are at `docs/build/contract-fragmentation.md` and `docs/understand/authorization.md`.
