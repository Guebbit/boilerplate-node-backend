---
source: scripts/contracts/authorization-bundle.ts
generated_at: 2026-12-14T07:09:14.397416+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/authorization-bundle.ts

## Purpose
A `tsx` script that builds `shared/authorization-keys.generated.yaml`. It assembles the file from one `authorization.yaml` fragment per module plus root and kernel residual files for app-level rules. It runs via `npm run regenerate`. With `--check` it asserts the committed file isn't stale. Because the script reads only fragments that exist, a module's rules disappear when the module is deleted.

## Key elements
- `OUTPUT_FILE`: `shared/authorization-keys.generated.yaml` under `REPO_ROOT`. Every backend reads it at boot.
- `PREFERRED_ORDER`: section order that mirrors the original hand-written file (`products`, `cart`, `orders`, … `observability`), with `core` between `locales` and `users`. It exists to keep a PHP port's diff small. It is a preference, not a registry.
- The top-level `writeOrCheck(...)` call has no exported symbols. It passes the output of `assembleAuthorizationKeys(...)` the following options:
  - `rootFile`: `shared/contracts/authorization-keys.root.yaml`, holding everything no module owns.
  - `kernelFile`: `shared/contracts/authorization-keys.kernel.yaml`, holding the app-level rules and sets that belong to `core` (see the comment about `src/kernel/translation.ts`'s translation port).
  - `modulesRoot`: `MODULES_ROOT`.
  - `preferred`: `PREFERRED_ORDER`.
  - The call is labelled `'its fragments'` and `'npm run regenerate'`, which are the source and regenerate-command text.

## Relationships
- `./authorization-assembly`: supplies `assembleAuthorizationKeys`, which merges the fragments. The check that the bundle reads only fragments that exist lives there.
- `./generated-file`: supplies `writeOrCheck`, which writes the file or, under `--check`, compares it to the committed copy.
- `../modules-on-disk`: supplies `REPO_ROOT` and `MODULES_ROOT` for resolving paths and locating module fragments.

## Notes
- This bundle is deliberately not in `scripts/contracts/bundle-registry.ts`. There, `shared` means the paired frontend holds a copy. This file is shared with a PHP twin in a repository this one can't access and has no pairing test for.
- A section's position in the output comes from `PREFERRED_ORDER`. See `scripts/contracts/section-order.ts` for how ordering is handled.
- Docs: `scripts/contracts/fragments.ts` (in place of the missing `docs/build/contract-fragmentation.md`) and `docs/understand/authorization.md#where-it-lives`.
