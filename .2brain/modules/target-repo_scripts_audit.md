---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: scripts/audit/
files: 30
updated: 2026-12-19T04:53:34.330918+00:00
---

# scripts/audit/

## Purpose

`scripts/audit/` holds the repo's audit suite. Most audits are AI-driven prompts, each in its own `<name>/SKILL.md`. A few small TypeScript tools and YAML rule registries support them. The audits report findings and don't gate the build. Shared ground rules are in `RULES.md`, and every `SKILL.md` starts by telling the reader to read that file and follow it.

## Key parts

- **`RULES.md`**: the common rules for all audits. Rule 6 is the "tripwire", which flags an audit that writes outside its own run folder.
- **Audit prompts (`*/SKILL.md`)**: one per audit. They are `api-http`, `api-style`, `cast-honesty`, `code-shape`, `comments`, `compliance-backend`, `compliance-frontend`, `ddd-drift`, `event-delivery`, `owasp-asvs`, `rate-limit-keys`, `reachability`, `silent-failures`, `spec-drift`, `spec-gaps`, `suite-bloat` and `test-honesty`.
- **Rule registries (YAML)**:
  - `api-standards.yaml`: rules for the HTTP-standards audit and the style-guide audit (Zalando by default). Each rule cites its source clause, the repo evidence to check, and any house promise.
  - `compliance-rules.yaml`: one shared registry that both compliance audits read. Each audit filters by `responsibility` and uses only its own `evidence.<side>` hints.
  - `owasp-asvs/asvs.yaml`: ASVS 5.0 requirements quoted verbatim, with hints on where the project's docs describe the defence.
  - `code-shape/large-by-design.yaml`: an allowlist of intentionally large files. It is currently empty.
- **Tripwire (`check-clean.ts`, `run-check-clean.ts`)**: `check-clean.ts` snapshots one or more git repos before an audit and compares them afterwards. `run-check-clean.ts` is the thin CLI wrapper that turns the result into an exit code. The logic is kept separate so a unit test can import it.
- **Code-shape helpers (`code-shape/scripts/`)**:
  - `shallow-candidates.ts` uses the TypeScript checker to count facts about shallow code. These include small functions with one or two users, pure forwarders, optional parameters no caller passes, and files with one or two importers. It only counts, and the audit makes the verdicts.
  - `generate-shallow-candidates.ts` is the CLI that writes the JSON report. It runs via `npm run audit:shallow`.
- **Test-honesty helper**: `test-honesty/eslint.candidates.config.ts` is a report-only ESLint config. It lists tests whose assertions are all weak. It is not part of the lint gate and runs via `npm run audit:test-candidates`.
- **Tier-parity (`tier-parity/`)**: `tier-parity.ts` compares neighbouring fork-tier branches with `git diff`. It checks that files outside `src/modules/` match, and it sorts each differing file as counted, allowed or unexplained. `tier-parity.yaml` defines the tiers and the allowed differences, each with a reason. `run-tier-parity.ts` is the CLI, run via `npm run audit:tier-parity`. The paired frontend carries a byte-identical copy of `tier-parity.ts`.

## How it connects

- Part of the wider `scripts/` tooling. The npm scripts named above (`audit:shallow`, `audit:test-candidates`, `audit:tier-parity`) are run from the repo root.
- The ddd-drift audit cites the tier-parity report.
- The listed dependencies also include `scripts/scaffold/`, `shared/cases/` and `src/infrastructure/adapters/`. The supplied material doesn't describe how this module uses them, so no relationship is claimed here.

## Where to start

- `RULES.md`: every audit follows it, and it explains the tripwire and run-folder conventions.
- One `SKILL.md`, such as `code-shape/SKILL.md`, together with its helper scripts. This shows how a prompt, a registry and a counting script fit together.

## Connected modules
```mermaid
flowchart LR
    m_scripts_audit["scripts/audit/"]
    m_scripts["scripts/<br/>40 files"]
    m_scripts_scaffold["scripts/scaffold/<br/>10 files"]
    m_shared_cases["shared/cases/<br/>12 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_scripts_audit --- m_scripts
    m_scripts_audit --- m_scripts_scaffold
    m_scripts_audit --- m_shared_cases
    m_scripts_audit --- m_src_infrastructure_adapters
    style m_scripts_audit stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_scaffold|scripts/scaffold/]] · [[target-repo_shared_cases|shared/cases/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]]

## Files
- `scripts/audit/RULES.md` — Every `scripts/audit/*/SKILL.md` starts with "read this file and follow it".
- `scripts/audit/api-http/SKILL.md` — name: api-http
- `scripts/audit/api-standards.yaml` — A rule registry for the API-standards audits. One audit judges eight HTTP web standards, and another judges one style guide: Zalando, unless the API clearly leans Google AIP. Each rule points to the clause in the standard it comes from. It also lists where in the repo to look for evidence, and any house promise the API makes beyond the standard.
- `scripts/audit/api-style/SKILL.md` — name: api-style
- `scripts/audit/cast-honesty/SKILL.md` — name: cast-honesty
- `scripts/audit/check-clean.ts` — The audit "tripwire" (rule 6 of `scripts/audit/RULES.md`): it detects whether an audit wrote anything outside its own run folder. It snapshots the state of one or more git repos before the audit and compares it afterwards. The logic lives apart from the CLI wrapper so the unit test can import it without executing it.
- `scripts/audit/code-shape/SKILL.md` — name: code-shape
- `scripts/audit/code-shape/large-by-design.yaml` — A YAML allowlist of files that are intentionally large. The code-shape audit's Large Class step skips every file listed here. It currently has no entries.
- `scripts/audit/code-shape/scripts/generate-shallow-candidates.ts` — A CLI entry script (`tsx`) that runs the `code-shape` audit's shallow-candidate analysis over the repo's TypeScript project and writes the result as a JSON report into `<out>`, the run's report folder. It is run through `npm run audit:shallow -- --out <dir> [path...]`. It is kept separate from the file that holds the counting logic so that logic can be unit-tested without triggering this script's side effects.
- `scripts/audit/code-shape/scripts/shallow-candidates.ts` — Computes the raw facts the `code-shape` audit uses to judge shallow code: small functions with one or two users, pure forwarders, optional parameters no caller passes, and files with one or two importers. It only counts; every verdict belongs to the audit. It uses the TypeScript checker rather than text search, so import aliases, re-exports, `obj.fn` reads off `{ fn }` objects, and destructured names resolve to the single function they name. Self-calls are not uses.
- `scripts/audit/comments/SKILL.md` — name: comments
- `scripts/audit/compliance-backend/SKILL.md` — name: compliance-backend
- `scripts/audit/compliance-frontend/SKILL.md` — name: compliance-frontend
- `scripts/audit/compliance-rules.yaml` — Shared compliance rule registry for the AI-driven audits. The backend and frontend audit prompts (`scripts/audit/compliance-backend/SKILL.md` and `scripts/audit/compliance-frontend/SKILL.md`) both read it. Each prompt filters rules by `responsibility` and evaluates only its own `evidence.<side>` hints. There is a single copy, and the frontend audit reads this one.
- `scripts/audit/ddd-drift/SKILL.md` — name: ddd-drift
- `scripts/audit/event-delivery/SKILL.md` — name: event-delivery
- `scripts/audit/owasp-asvs/SKILL.md` — name: owasp-asvs
- `scripts/audit/owasp-asvs/asvs.yaml` — A rule registry for the backend half of an OWASP ASVS 5.0 audit. Each row holds one ASVS requirement, quoted verbatim, plus hints on where the project's docs describe the matching defence. The requirement text comes from the official ASVS v5.0.0 CSV. It was generated once on 2026-11-25 and has been edited by hand since, because there is no generator to re-run. Only the evidence hints are original to this repo.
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
- `scripts/audit/tier-parity/tier-parity.yaml` — Configuration for the tier-parity audit, read by `tier-parity.ts`. It defines the codebase tiers and lists the differences allowed between them. The rule is that files outside `src/modules/` are identical on every tier, apart from what this file lists. Only differences that are right by design are listed. Drift is fixed, not listed, so it stays in the report until it is resolved.

---
[[target-repo_INDEX|← target-repo index]]
