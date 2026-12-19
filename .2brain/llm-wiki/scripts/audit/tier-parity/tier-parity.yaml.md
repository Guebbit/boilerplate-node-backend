---
source: scripts/audit/tier-parity/tier-parity.yaml
generated_at: 2026-12-19T04:25:26.178899+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/tier-parity/tier-parity.yaml

## Purpose
Configuration for the tier-parity audit, read by `tier-parity.ts`. It defines the codebase tiers and lists the differences allowed between them. The rule is that files outside `src/modules/` are identical on every tier, apart from what this file lists. Only differences that are right by design are listed. Drift is fixed, not listed, so it stays in the report until it is resolved.

## Key elements
- `tiers`: the tiers in merge-forward order, each with a `name` and the git `ref` (branch) that holds it in this checkout: `empty` (`main`), `core` (`core`), `shop` (`demo-shop`).
- `counted`: folders that differ with the modules by design (`docs/`, `tests/`, `public/`, `cypress/`, `.claude/`, `.2brain/`). They are counted in the report but never listed individually.
- `allowed`: the allowlist. Each entry has `between: [tierA, tierB]`, a `path`, and a `reason`. A path ending in `/` is a folder. Anything else is a single file. The visible entries fall into these groups:
  - **Manifests and docs:** `package.json`, the lock file, `README.md` and `INSTALL.md`, which describe each tier's own modules.
  - **Deploy and service files:** `.env-example`, compose files, `docker/`, `k8s/`, and `scripts/setup/` files.
  - **GitHub workflows:** `.github/workflows/*`. GitHub reads workflows only from `.github/`, so a module cannot own them. Some are shop-only, and the shop's scheduled runs fall on its own days.
  - **Demo scenarios:** `scenarios/` and the mutation baseline file.
  - **Generated files:** `shared/*.generated.*` files assembled from module fragments.
  - **Shared lists with one row per module:** `jest.config.js`, `eslint.config.ts`, `knip.config.ts`, `stryker.json`, audit rule files, `scripts/tool.ts`, and authorization cases and roles.
  - **Files only a later tier has:** for example the zammad scripts and jest configs, `scripts/contracts/alert-rules-assembly.ts` and `scripts/contracts/alert-rules-bundle.ts`. The earlier tiers have no module that uses them.

## Relationships
- `scripts/audit/tier-parity/tier-parity.ts` loads this file and compares the tiers' branches against it. The header comment says the tool compares `main`, `core` and `demo-shop`, with `poc-shop-backend` checked out here.

## Notes
- Entries are per tier pair. The same path usually appears twice, once for `[empty, core]` and once for `[core, shop]`, when both pairs differ.
- Adding an entry hides a difference from the report. Per the header, genuine drift (a shared file a later tier changed, or one holding a later tier's words) should be fixed instead.
- Several `reason` strings are shared boilerplate, such as "a shared list with one row per module the tier has".
- The `allowed` list continues past the part of the file visible here.
