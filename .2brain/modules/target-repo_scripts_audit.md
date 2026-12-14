---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: scripts/audit/
files: 30
updated: 2026-12-14T09:37:36.521890+00:00
---

# scripts/audit/

## Purpose

`scripts/audit/` holds the repo's audit suite. Most audits are AI-driven skills, each in its own folder with a `SKILL.md`. They share a common set of rules and rule registries. A few small TypeScript tools supply raw facts or enforce run hygiene. The audits are report-only: they read the repo and write findings into a run folder. They don't edit code.

## Key parts

- **Shared rules**: `RULES.md`. Every `*/SKILL.md` begins by telling the agent to read and follow this file. Rule 6 of it is the "tripwire".
- **Audit skills** (one `SKILL.md` per folder):
  - Code and tests: `code-shape`, `comments`, `silent-failures`, `reachability`, `suite-bloat`, `test-honesty`, `cast-honesty`
  - Specs and design: `spec-drift`, `spec-gaps`, `ddd-drift`
  - API: `api-http`, `api-style`
  - Compliance and security: `compliance-backend`, `compliance-frontend`, `owasp-asvs`
  - Runtime behaviour: `event-delivery`, `rate-limit-keys`
- **Rule registries (YAML)**:
  - `api-standards.yaml` is read by `api-http` and `api-style`. Each rule ties a standard's clause to places in the repo.
  - `compliance-rules.yaml` is shared by the backend and frontend compliance skills. Each skill filters it by `responsibility` and uses only its own `evidence.<side>` hints.
  - `owasp-asvs/asvs.yaml` is a hand-maintained registry of ASVS 5.0.0 backend requirements with project evidence hints.
- **Tripwire**: `check-clean.ts` snapshots git repos before an audit and compares afterwards. This detects writes outside the audit's run folder. `run-check-clean.ts` is the thin CLI wrapper that turns the result into an exit code.
- **code-shape helpers**:
  - `shallow-candidates.ts` counts facts for judging shallow code using the TypeScript checker. It only counts and leaves verdicts to the audit.
  - `generate-shallow-candidates.ts` writes that report as JSON, run via `npm run audit:shallow`.
  - `large-by-design.yaml` is an allowlist for the Large Class step. It is currently empty.
- **test-honesty helper**: `eslint.candidates.config.ts` is a report-only ESLint config that lists weak-assertion tests. It runs via `npm run audit:test-candidates` and is not part of the lint gate.
- **tier-parity**: `tier-parity.ts` is a report-only check that files outside `src/modules/` match across the fork tiers (empty, core, shop). It diffs neighbouring tier branches with `git diff`. `tier-parity.yaml` lists the allowed differences. `run-tier-parity.ts` is the CLI, run via `npm run audit:tier-parity`.

## How it connects

- The audit skills read the repo root, and probably other areas such as `docs/understand/` and `src/infrastructure/adapters/`, as evidence. Only the registries' evidence hints (docs anchors, repo places) are documented here, so the exact targets are not confirmed.
- `tier-parity` inspects files outside `src/modules/` across tier branches. The ddd-drift audit cites its report.
- The TypeScript tools and `npm run audit:*` entries are wired up from the repo root. The `audit:shallow`, `audit:test-candidates` and `audit:tier-parity` scripts are the ones named in the evidence.
- The graph also links this module to `scripts/`, `scripts/scaffold/`, `shared/cases/` and `shared/contracts/`. The provided evidence doesn't describe those links, so none are claimed here.
- The paired frontend repo carries a byte-identical copy of `tier-parity.ts`. `compliance-rules.yaml` is kept in one place so the frontend audit reads the same copy.

## Where to start

- `scripts/audit/RULES.md`: the contract every audit follows, including the tripwire rule.
- A representative skill such as `scripts/audit/code-shape/SKILL.md`, to see how a `SKILL.md` pairs with its helper scripts and allowlist.

## Connected modules
```mermaid
flowchart LR
    m_scripts_audit["scripts/audit/"]
    m_docs_understand["docs/understand/<br/>58 files"]
    m_scripts["scripts/<br/>35 files"]
    m_scripts_scaffold["scripts/scaffold/<br/>10 files"]
    m_shared_cases["shared/cases/<br/>12 files"]
    m_shared_contracts["shared/contracts/<br/>10 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_scripts_audit --- m_docs_understand
    m_scripts_audit --- m_scripts
    m_scripts_audit --- m_scripts_scaffold
    m_scripts_audit --- m_shared_cases
    m_scripts_audit --- m_shared_contracts
    m_scripts_audit --- m_src_infrastructure_adapters
    style m_scripts_audit stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docs_understand|docs/understand/]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_scaffold|scripts/scaffold/]] · [[target-repo_shared_cases|shared/cases/]] · [[target-repo_shared_contracts|shared/contracts/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]]

## Files
- `scripts/audit/RULES.md` — Every `scripts/audit/*/SKILL.md` starts with "read this file and follow it".
- `scripts/audit/api-http/SKILL.md` — name: api-http
- `scripts/audit/api-standards.yaml` — A YAML registry of API-standards rules, read by two audits: `api-http` (judges eight HTTP web standards) and `api-style` (judges one style guide, Zalando unless the API clearly leans Google AIP). Each rule ties a clause of a standard to the places in this repo where the audit should look. The registry's header comment documents the field schema and the per-standard rule budgets.
- `scripts/audit/api-style/SKILL.md` — name: api-style
- `scripts/audit/cast-honesty/SKILL.md` — name: cast-honesty
- `scripts/audit/check-clean.ts` — The audit "tripwire" (rule 6 of `scripts/audit/RULES.md`): it detects whether an audit wrote anything outside its own run folder. It snapshots the state of one or more git repos before the audit and compares it afterwards. The logic lives apart from the CLI wrapper so the unit test can import it without executing it.
- `scripts/audit/code-shape/SKILL.md` — name: code-shape
- `scripts/audit/code-shape/large-by-design.yaml` — An allowlist of files that the code-shape audit's Large Class step skips because they are large on purpose. Each entry is a repo-relative path plus the reason one job needs that many lines. It currently has no entries.
- `scripts/audit/code-shape/scripts/generate-shallow-candidates.ts` — A CLI entry script (`tsx`) that runs the `code-shape` audit's shallow-candidate analysis over the repo's TypeScript project and writes the result as a JSON report into `<out>`, the run's report folder. It is run through `npm run audit:shallow -- --out <dir> [path...]`. It is kept separate from the file that holds the counting logic so that logic can be unit-tested without triggering this script's side effects.
- `scripts/audit/code-shape/scripts/shallow-candidates.ts` — Computes the raw facts the `code-shape` audit uses to judge shallow code: small functions with one or two users, pure forwarders, optional parameters no caller passes, and files with one or two importers. It only counts; every verdict belongs to the audit. It uses the TypeScript checker rather than text search, so import aliases, re-exports, `obj.fn` reads off `{ fn }` objects, and destructured names resolve to the single function they name. Self-calls are not uses.
- `scripts/audit/comments/SKILL.md` — name: comments
- `scripts/audit/compliance-backend/SKILL.md` — name: compliance-backend
- `scripts/audit/compliance-frontend/SKILL.md` — name: compliance-frontend
- `scripts/audit/compliance-rules.yaml` — Shared compliance rule registry for the AI-driven audits. Both the backend and frontend compliance skills read it, filter by each rule's `responsibility`, and evaluate only their own `evidence.<side>` hints. It is kept in one place so the frontend audit reads this same copy rather than a duplicate.
- `scripts/audit/ddd-drift/SKILL.md` — name: ddd-drift
- `scripts/audit/event-delivery/SKILL.md` — name: event-delivery
- `scripts/audit/owasp-asvs/SKILL.md` — name: owasp-asvs
- `scripts/audit/owasp-asvs/asvs.yaml` — A hand-maintained registry of OWASP ASVS 5.0.0 requirements (backend half) that the ASVS audit skill reads. Each row carries the verbatim requirement text plus project-specific evidence hints (docs anchors) showing where the defence is described. It was generated once from the official v5.0.0 CSV on 2026-11-25 and edited by hand since; there is no generator to re-run.
- `scripts/audit/rate-limit-keys/SKILL.md` — name: rate-limit-keys
- `scripts/audit/reachability/SKILL.md` — name: reachability
- `scripts/audit/run-check-clean.ts` — Executable command-line entry point (`#!/usr/bin/env tsx`) for the audit tripwire (rule 6 of the audit rules). It is a thin wrapper that passes command-line arguments to the real logic in `check-clean.ts` and uses the result as the process exit code.
- `scripts/audit/silent-failures/SKILL.md` — name: silent-failures
- `scripts/audit/spec-drift/SKILL.md` — name: spec-drift
- `scripts/audit/spec-gaps/SKILL.md` — name: spec-gaps
- `scripts/audit/suite-bloat/SKILL.md` — name: suite-bloat
- `scripts/audit/test-honesty/SKILL.md` — name: test-honesty
- `scripts/audit/test-honesty/eslint.candidates.config.ts` — A report-only ESLint flat config for the `test-honesty` audit. It lists every `it(...)`/`test(...)` whose assertions are all weak (e.g. only `toBeDefined`). It is not part of the lint gate, because it yields about 113 hits for about 6 real findings. It is run only by `npm run audit:test-candidates`.
- `scripts/audit/tier-parity/run-tier-parity.ts` — Command-line entry point for the tier-parity check, run via `npm run audit:tier-parity` from the repo root. It prints the differences between neighbouring tiers that `tier-parity.yaml` does not explain. It is a report, not a gate.
- `scripts/audit/tier-parity/tier-parity.ts` — Report-only audit that checks the files outside `src/modules/` are the same on every fork tier, apart from differences `tier-parity.yaml` names with a reason. It compares neighbouring tier branches with `git diff` and sorts each differing file into counted, allowed, or unexplained. It never edits a branch. It is run by `npm run audit:tier-parity` and cited by the ddd-drift audit. The paired frontend carries a byte-identical copy of this file.
- `scripts/audit/tier-parity/tier-parity.yaml` — Configuration for the tier-parity audit. It defines the tiers of the codebase (empty, core, shop) and lists the differences allowed between adjacent tiers. The rule is that files outside `src/modules/` are identical on every tier, except for what this file lists. Anything not listed shows up as drift in the report and should be fixed, not listed.

---
[[target-repo_INDEX|← target-repo index]]
