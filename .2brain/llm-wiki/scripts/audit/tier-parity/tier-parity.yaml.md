---
source: scripts/audit/tier-parity/tier-parity.yaml
source_sha256: 21aa5b299c39e25aba2d08c88f231b2a61bad3eb666be650ac77a0fb641d108f
context_sha256: bf9618bc8517f4e587292ce6eeac8cf49f8e9bbfcb6adc3abf1bdeae4e42c593
generated_at: 2026-12-14T07:07:49.079619+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/tier-parity/tier-parity.yaml

## Purpose
Configuration for the tier-parity audit. It defines the tiers of the codebase (empty, core, shop) and lists the differences allowed between adjacent tiers. The rule is that files outside `src/modules/` are identical on every tier, except for what this file lists. Anything not listed shows up as drift in the report and should be fixed, not listed.

## Key elements
- `tiers`: the tiers in merge-forward order, each with a `name` and the git `ref` (branch) that holds it in this checkout. The tiers are `empty` (`main`), `core` (`core`) and `shop` (`demo-shop`).
- `counted`: folders that differ with the modules by design: `docs/`, `tests/`, `public/`, `cypress/`, `.claude/` and `.2brain/`. These are counted in the report but never listed individually.
- `allowed`: the list of permitted differences. Each entry has:
  - `between`: a pair of tiers, `[empty, core]` or `[core, shop]`.
  - `path`: a file, or a folder if it ends in `/`.
  - `reason`: a short justification.
- The `allowed` entries are grouped by reason, with comments for each group:
  - Package manifests and docs: `package.json`, `README.md`, `INSTALL.md`.
  - Deploy and service files: `.env-example`, compose files, `docker/`, `k8s/`, setup scripts.
  - GitHub workflows: the zammad advisories workflow, which GitHub only reads from `.github/`.
  - Demo scenarios (`scenarios/`) and the mutation baseline.
  - Generated files assembled from module fragments, such as the `*.generated.yaml` files and the personas schema.
  - Shared lists with one row per module: the jest, eslint, knip and stryker configs, audit rule tables, `scripts/tool.ts`, `dependency-groups.ts` and authorization cases.
  - Files that only a later tier has, such as the zammad scripts, the helpdesk UI script, and some `src/` primitives and persistence files.
  - Per-tier decisions: `CLAUDE.md` and the `SKILL.md` files for the code-shape and silent-failures audits.
  - A further group, "Decided per tier by a card", which begins with an `[empty, core]` entry. The rest is not shown here.

## Relationships
- `scripts/audit/tier-parity/tier-parity.ts` reads this file (per the header comment). It compares the tiers' branches and applies these lists to separate allowed differences from drift.

## Notes
- Entries are per tier pair, so a path that differs in both pairs needs two entries. This is why `package.json`, `jest.config.js` and others appear twice.
- Only differences that are right by design belong here. Listing a drifted file would hide a real problem.
- The comment "Shared lists that hold one row per module;." has a stray `;.`, which is harmless.
- The tool compares the `empty`, `core` and `shop` tiers. The shop is `demo-shop`, with `poc-shop-backend` checked out in this checkout.
