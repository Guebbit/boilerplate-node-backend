---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: scripts/audit/
files: 29
updated: 2026-12-14T14:22:22.930501+00:00
---

# scripts/audit/

## Purpose

`scripts/audit/` holds the repository's audit toolkit. Each audit is a `SKILL.md` prompt (an agent follows it) that judges the code or docs against a rule set or a set of heuristics. Beside the prompts sit the rule registries they read, a few TypeScript helpers that compute raw facts, and a "tripwire" that checks an audit didn't change anything it shouldn't have. The helpers only gather facts or report. Verdicts belong to the audit skills.

## Key parts

- **`RULES.md`**: the shared rules. Every audit's `SKILL.md` starts by telling the reader to read it and follow it. Rule 6 is the tripwire.
- **Audit skills** (one folder each, each with a `SKILL.md`):
  - Code and tests: `code-shape`, `comments`, `silent-failures`, `reachability`, `test-honesty`, `suite-bloat`, `cast-honesty`.
  - Specs and design: `spec-drift`, `spec-gaps`, `ddd-drift`.
  - Behaviour: `event-delivery`, `rate-limit-keys`.
  - Standards and compliance: `api-http`, `api-style`, `compliance-backend`, `compliance-frontend`, `owasp-asvs`.
- **Rule registries (YAML)**:
  - `api-standards.yaml` holds clauses from RFCs and style guides, with evidence locations. `api-http` and `api-style` read it.
  - `compliance-rules.yaml` is shared by the backend and frontend compliance audits. Each audit filters it by `responsibility` and reads its own `evidence.<side>` hints. It also has a `suggested_rules:` staging area for rules awaiting human approval.
  - `owasp-asvs/asvs.yaml` holds the ASVS 5.0 level 1 and 2 requirements, with evidence hints pointing to docs pages. It was generated once and has been hand-edited since, so there is no generator to re-run.
  - `code-shape/large-by-design.yaml` is an allowlist of intentionally large files. It is currently empty.
- **Tripwire**: `check-clean.ts` snapshots git repo state before an audit and compares it afterwards. It reports anything that changed outside the audit's run folder. `run-check-clean.ts` is the thin CLI wrapper that turns the result into an exit code.
- **Code-shape helpers** (`code-shape/scripts/`):
  - `shallow-candidates.ts` uses the TypeScript checker to count shallow-code facts: tiny functions with few users, pure forwarders, unused optional parameters, and files with one or two importers.
  - `generate-shallow-candidates.ts` is the CLI (`npm run audit:shallow`) that writes `shallow.json` to the report folder.
- **`test-honesty/eslint.candidates.config.ts`**: a report-only ESLint config that lists tests whose assertions are all weak. It is run via `npm run audit:test-candidates` and is not part of the lint gate, because it produces many false hits.
- **Tier-parity** (`tier-parity/`): `tier-parity.ts` checks that files outside `src/modules/` are identical across fork tiers, except for differences a tier-parity config names with a reason. `run-tier-parity.ts` is the CLI (`npm run audit:tier-parity`). It only reports and always exits 0.

## How it connects

- The `npm run audit:*` commands run from the repo root and are wired up from `scripts/`. This module is the home for those audit scripts.
- The audits judge the application code and documentation. The listed dependencies suggest they inspect `src/infrastructure/http/` (for example `api-http` and `api-style`) and `src/infrastructure/adapters/`. They also read `shared/` and the docs under `docs/understand/`, which the evidence hints point to.
- Only the tier-parity check is documented as feeding another audit: it is cited by `ddd-drift`.
- The paired frontend carries a byte-identical copy of `tier-parity.ts`. The frontend compliance audit reads the shared `compliance-rules.yaml` from here.

## Where to start

- `RULES.md`: it defines the conventions every audit follows, including the tripwire.
- Any one `SKILL.md`, such as `code-shape/SKILL.md`, to see how an audit pairs a prompt with its helper scripts and registries.

## Connected modules
```mermaid
flowchart LR
    m_scripts_audit["scripts/audit/"]
    m_docs_understand["docs/understand/<br/>65 files"]
    m_scripts["scripts/<br/>88 files"]
    m_shared["shared/<br/>26 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_scripts_audit --- m_docs_understand
    m_scripts_audit --- m_scripts
    m_scripts_audit --- m_shared
    m_scripts_audit --- m_src_infrastructure_adapters
    m_scripts_audit --- m_src_infrastructure_http
    style m_scripts_audit stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docs_understand|docs/understand/]] · [[target-repo_scripts|scripts/]] · [[target-repo_shared|shared/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]]

## Files
- `scripts/audit/RULES.md` — Every `scripts/audit/*/SKILL.md` starts with "read this file and follow it".
- `scripts/audit/api-http/SKILL.md` — name: api-http
- `scripts/audit/api-standards.yaml` — Rule registry for the API-standards audits. Each entry is one clause from an RFC or style guide, with the evidence locations an auditor should check. Two audits read it: `api-http` judges the eight HTTP web standards, and `api-style` judges one style guide (Zalando, unless the API clearly leans Google AIP). It has the same top-level shape as `compliance-rules.yaml` (`version`, `rules`), but the per-rule fields differ.
- `scripts/audit/api-style/SKILL.md` — name: api-style
- `scripts/audit/cast-honesty/SKILL.md` — name: cast-honesty
- `scripts/audit/check-clean.ts` — The audit "tripwire" (rule 6 of `scripts/audit/RULES.md`). It snapshots the state of one or more git repos before an audit and compares it afterwards, reporting anything that changed outside the audit's own run folder. The logic lives here, apart from the CLI wrapper, so its unit test can import it without running it.
- `scripts/audit/code-shape/SKILL.md` — name: code-shape
- `scripts/audit/code-shape/large-by-design.yaml` — An allowlist of files that the code-shape audit's Large Class step should skip because they are large on purpose. Each entry is a repo-relative path plus the reason one job needs that many lines. It currently holds no entries.
- `scripts/audit/code-shape/scripts/generate-shallow-candidates.ts` — A CLI entry script (`npm run audit:shallow -- --out <dir> [path...]`) that builds a TypeScript program for the whole repo, runs `findShallowCandidates` over a chosen scope, and writes the result to `<out>/shallow.json` in the audit's report folder. It is kept separate from `./shallow-candidates.ts` so that module's unit test can import the counting logic without triggering this script's side effects.
- `scripts/audit/code-shape/scripts/shallow-candidates.ts` — Computes the raw facts the `code-shape` audit uses to judge shallow code: small functions with one or two users, pure forwarders, optional parameters no caller passes, and files with one or two importers. It only counts; every verdict belongs to the audit. It uses the TypeScript checker rather than text search, so import aliases, re-exports, `obj.fn` reads off `{ fn }` objects, and destructured names resolve to the single function they name. Self-calls are not uses.
- `scripts/audit/comments/SKILL.md` — name: comments
- `scripts/audit/compliance-backend/SKILL.md` — name: compliance-backend
- `scripts/audit/compliance-frontend/SKILL.md` — name: compliance-frontend
- `scripts/audit/compliance-rules.yaml` — Shared compliance rule registry used by the backend and frontend compliance audits. Each audit prompt reads `rules:`, filters by `responsibility`, and evaluates only its own `evidence.<side>` hints. The file lives in one place, and the frontend audit reads this copy. It also holds a `suggested_rules:` staging area for candidate rules awaiting human approval.
- `scripts/audit/ddd-drift/SKILL.md` — name: ddd-drift
- `scripts/audit/event-delivery/SKILL.md` — name: event-delivery
- `scripts/audit/owasp-asvs/SKILL.md` — name: owasp-asvs
- `scripts/audit/owasp-asvs/asvs.yaml` — Backend half of the OWASP ASVS 5.0 rule registry, read by the `owasp-asvs` audit skill (`SKILL.md`). It lists ASVS 5.0.0 level 1 and 2 requirements, with the requirement text kept verbatim. Each requirement carries "evidence hints" that point to the docs pages describing the matching defence. The data was generated once from the official v5.0.0 CSV on 2026-11-25 and has been edited by hand since. There is no generator to re-run.
- `scripts/audit/rate-limit-keys/SKILL.md` — name: rate-limit-keys
- `scripts/audit/reachability/SKILL.md` — name: reachability
- `scripts/audit/run-check-clean.ts` — Executable command-line entry point (`#!/usr/bin/env tsx`) for the audit tripwire (rule 6 of the audit rules). It is a thin wrapper that passes command-line arguments to the real logic in `check-clean.ts` and uses the result as the process exit code.
- `scripts/audit/silent-failures/SKILL.md` — name: silent-failures
- `scripts/audit/spec-drift/SKILL.md` — name: spec-drift
- `scripts/audit/spec-gaps/SKILL.md` — name: spec-gaps
- `scripts/audit/suite-bloat/SKILL.md` — name: suite-bloat
- `scripts/audit/test-honesty/SKILL.md` — name: test-honesty
- `scripts/audit/test-honesty/eslint.candidates.config.ts` — A report-only ESLint flat config for the `test-honesty` audit. It lists every `it(...)`/`test(...)` whose assertions are all weak (e.g. only `toBeDefined`). It is not part of the lint gate, because it yields about 113 hits for about 6 real findings. It is run only by `npm run audit:test-candidates`.
- `scripts/audit/tier-parity/run-tier-parity.ts` — Command-line entry point for the tier-parity check, run with `npm run audit:tier-parity` from the repo root. It prints the differences between neighbouring tiers that the tier-parity config does not explain. It is a report: it exits 0 whatever it finds.
- `scripts/audit/tier-parity/tier-parity.ts` — Checks that the files outside `src/modules/` are the same on every fork tier, apart from differences that a tier-parity config file names with a reason. It only reports: it lists what differs and never edits a branch. It is run by `npm run audit:tier-parity` and cited by the ddd-drift audit. The paired frontend carries a byte-identical copy of this file.

---
[[target-repo_INDEX|← target-repo index]]
