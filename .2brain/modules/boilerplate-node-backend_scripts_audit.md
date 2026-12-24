---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: scripts/audit/
files: 27
updated: 2026-12-24T23:47:09.701957+00:00
---

# scripts/audit/

## Purpose

`scripts/audit/` holds the repo's AI-driven audits. Each audit is a skill (`<name>/SKILL.md`) that an agent follows, plus the rule registries, helper scripts and safety check those skills depend on. Audits are read-only: they write reports into their own run folder, and a tripwire checks that nothing else was touched.

## Key parts

- **Shared rules** — `RULES.md` is the contract every `*/SKILL.md` begins by pointing to ("read this file and follow it"). Rule 6 of it is the "audit wrote nothing outside its run folder" check.
- **Tripwire** — `check-clean.ts` snapshots the state of one or more git repos before an audit and compares it afterwards. `run-check-clean.ts` is the thin `tsx` CLI wrapper that passes its arguments through and uses the result as the exit code. The logic is kept separate so a unit test can import it.
- **Audit skills** — one directory per audit:
  - Compliance and security: `compliance-backend`, `compliance-frontend`, `owasp-asvs`, `rate-limit-keys`.
  - API standards: `api-http`, `api-style`.
  - Code and tests: `code-shape`, `comments`, `silent-failures`, `suite-bloat`, `test-honesty`, `cast-honesty`.
  - Design and spec: `ddd-drift`, `spec-drift`, `spec-gaps`, `reachability`, `event-delivery`.
- **Rule registries (YAML)**
  - `compliance-rules.yaml` is shared by the backend and frontend compliance skills. Each filters rules by `responsibility` and reads only its own `evidence.<side>` hints.
  - `api-standards.yaml` is read by `api-http` (eight HTTP web standards) and `api-style` (Zalando, or Google AIP if the API clearly leans that way). It has the same top-level shape (`version`, `rules`) as `compliance-rules.yaml` but different per-rule fields.
  - `owasp-asvs/asvs.yaml` is a hand-maintained set of OWASP ASVS 5.0.0 backend requirements. It is licensed CC BY-SA 4.0, and that licence covers this file only.
- **code-shape tooling** — `scripts/generate-shallow-candidates.ts` is the CLI, run as `npm run audit:shallow -- --out <dir>`. It writes a JSON report. `scripts/shallow-candidates.ts` does the counting with the TypeScript checker: small functions with few users, pure forwarders, unused optional parameters, and files with one or two importers. It only counts, and the audit makes every verdict. `large-by-design.yaml` is an allowlist of intentionally large files for the Large Class step. It is currently empty.
- **test-honesty candidates** — `eslint.candidates.config.ts` is a report-only ESLint config. It lists tests whose assertions are all weak. It is not part of the lint gate because it is noisy, with about 113 hits for about 6 real findings. It runs through `npm run audit:test-candidates`.

## How it connects

The supplied evidence names the neighbouring modules but doesn't describe the links, so I'm only stating what it supports. This module sits under `scripts/`, and its helpers run through npm scripts defined at the repository root (`audit:shallow`, `audit:test-candidates`). The audits use git repo state for the tripwire. The rest of the dependency list (`docs/understand/`, `docs/understand/defences/`, `scripts/scaffold/`, `shared/cases/`, `shared/contracts/`) is probably the code and documentation the audits inspect. I can't confirm the exact relationships from the files given.

## Where to start

- `RULES.md` — the ground rules every audit skill follows, including the tripwire rule.
- A single `SKILL.md`, such as `code-shape/SKILL.md`, together with its helper scripts. It shows how an audit, its registry and its candidate-generating tooling fit together.

## Connected modules
```mermaid
flowchart LR
    m_scripts_audit["scripts/audit/"]
    m_docs_understand["docs/understand/<br/>58 files"]
    m_docs_understand_defences["docs/understand/defences/<br/>20 files"]
    m_scripts["scripts/<br/>50 files"]
    m_scripts_scaffold["scripts/scaffold/<br/>10 files"]
    m_shared_cases["shared/cases/<br/>12 files"]
    m_shared_contracts["shared/contracts/<br/>10 files"]
    m_scripts_audit --- m_docs_understand
    m_scripts_audit --- m_docs_understand_defences
    m_scripts_audit --- m_scripts
    m_scripts_audit --- m_scripts_scaffold
    m_scripts_audit --- m_shared_cases
    m_scripts_audit --- m_shared_contracts
    style m_scripts_audit stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_docs_understand|docs/understand/]] · [[boilerplate-node-backend_docs_understand_defences|docs/understand/defences/]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_scaffold|scripts/scaffold/]] · [[boilerplate-node-backend_shared_cases|shared/cases/]] · [[boilerplate-node-backend_shared_contracts|shared/contracts/]]

## Files
- `scripts/audit/RULES.md` — Every `scripts/audit/*/SKILL.md` starts with "read this file and follow it".
- `scripts/audit/api-http/SKILL.md` — name: api-http
- `scripts/audit/api-standards.yaml` — This is the rule registry for the API-standards audits. Two audit skills read it. `api-http` judges the eight HTTP web standards, and `api-style` judges one style guide, which is Zalando unless the API clearly leans Google AIP. Each rule ties a clause of an external standard to the places in the repo where compliance can be checked. It has the same top-level shape as `compliance-rules.yaml` (`version`, `rules`) but different per-rule fields.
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
- `scripts/audit/compliance-rules.yaml` — This is the shared compliance rule registry for the AI audit prompts. The backend and frontend audit skills both read it. Each skill filters the rules by `responsibility` and evaluates only its own `evidence.<side>` hints. The registry lives in one place, and the frontend audit reads this same copy.
- `scripts/audit/ddd-drift/SKILL.md` — name: ddd-drift
- `scripts/audit/event-delivery/SKILL.md` — name: event-delivery
- `scripts/audit/owasp-asvs/SKILL.md` — name: owasp-asvs
- `scripts/audit/owasp-asvs/asvs.yaml` — A hand-maintained registry of OWASP ASVS 5.0.0 requirements for the backend half of the app. The ASVS audit skill (`SKILL.md`) reads it to drive a requirement-by-requirement security audit. The requirement text comes verbatim from the official v5.0.0 CSV, generated once on 2026-11-25 and edited by hand since (there is no generator). Only the `evidence` hints are original. The file is a separate work under CC BY-SA 4.0, and that licence covers this file alone, not the surrounding repository.
- `scripts/audit/rate-limit-keys/SKILL.md` — name: rate-limit-keys
- `scripts/audit/reachability/SKILL.md` — name: reachability
- `scripts/audit/run-check-clean.ts` — Executable command-line entry point (`#!/usr/bin/env tsx`) for the audit tripwire (rule 6 of the audit rules). It is a thin wrapper that passes command-line arguments to the real logic in `check-clean.ts` and uses the result as the process exit code.
- `scripts/audit/silent-failures/SKILL.md` — name: silent-failures
- `scripts/audit/spec-drift/SKILL.md` — name: spec-drift
- `scripts/audit/spec-gaps/SKILL.md` — name: spec-gaps
- `scripts/audit/suite-bloat/SKILL.md` — name: suite-bloat
- `scripts/audit/test-honesty/SKILL.md` — name: test-honesty
- `scripts/audit/test-honesty/eslint.candidates.config.ts` — A report-only ESLint flat config for the `test-honesty` audit. It lists every `it(...)`/`test(...)` whose assertions are all weak (e.g. only `toBeDefined`). It is not part of the lint gate, because it yields about 113 hits for about 6 real findings. It is run only by `npm run audit:test-candidates`.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
