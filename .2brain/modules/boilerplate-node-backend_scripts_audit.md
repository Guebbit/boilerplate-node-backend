---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: scripts/audit/
files: 27
updated: 2026-12-29T05:30:05.478890+00:00
---

# scripts/audit/

## Purpose

`scripts/audit/` holds the repo's AI-driven audits. Each audit is a `SKILL.md` prompt in its own subfolder. Shared rules live in `RULES.md`, and every skill starts by telling the agent to read that file and follow it. Some audits are backed by YAML rule registries or small TypeScript helpers that compute facts for the audit to judge. A tripwire script checks that an audit wrote nothing outside its own run folder.

## Key parts

- **Audit skills** (`*/SKILL.md`): one per audit.
  - Code quality: `code-shape`, `comments`, `silent-failures`, `reachability`, `suite-bloat`, `cast-honesty`, `test-honesty`.
  - Design and spec: `ddd-drift`, `spec-drift`, `spec-gaps`, `event-delivery`, `rate-limit-keys`.
  - API: `api-http` and `api-style`.
  - Compliance and security: `compliance-backend`, `compliance-frontend` and `owasp-asvs`.
- **`RULES.md`**: the common rules every audit follows. Rule 6 is the "tripwire" requirement.
- **Rule registries (YAML)**:
  - `compliance-rules.yaml` is shared by the backend and frontend compliance audits. Each audit filters rules by `responsibility` and reads only its own `evidence.<side>` hints.
  - `api-standards.yaml` is read by `api-http` (eight HTTP web standards) and `api-style` (one style guide: Zalando, unless the API leans Google AIP). Each rule points at a standard's clause, the repo places to inspect, and whether a known difference excuses it.
  - `owasp-asvs/asvs.yaml` holds the backend OWASP ASVS 5.0.0 requirements, with verbatim text and evidence hints pointing at documentation pages.
- **Tripwire** (`check-clean.ts`, `run-check-clean.ts`): `check-clean.ts` snapshots the state of one or more git repos before an audit and compares it afterwards, to detect writes outside the run folder. `run-check-clean.ts` is the thin `tsx` CLI wrapper that turns the result into an exit code. The logic is kept separate so a unit test can import it.
- **`code-shape/` helpers**:
  - `scripts/shallow-candidates.ts` uses the TypeScript checker to count facts about shallow code. It counts small functions with few users, pure forwarders, unused optional parameters, and files with one or two importers. It only counts, and the audit makes every verdict.
  - `scripts/generate-shallow-candidates.ts` is the CLI that writes the JSON report. It runs via `npm run audit:shallow -- --out <dir> [path...]`.
  - `large-by-design.yaml` is an allowlist of intentionally large files for the Large Class step. It currently has no entries.
- **`test-honesty/eslint.candidates.config.ts`**: a report-only ESLint config that lists tests whose assertions are all weak. It is not part of the lint gate and is run via `npm run audit:test-candidates`. It produces about 113 hits for about 6 real findings.

## How it connects

The module is wired to the repo through `npm run` scripts (`audit:shallow`, `audit:test-candidates`) and sits under `scripts/` with the other tooling. The audits inspect the repository root and its code, and the compliance, API and ASVS skills judge that code against their YAML registries. The tripwire works on git repo state. The dependency graph also links this module to `scripts/scaffold/` and `shared/`, but the provided material doesn't describe those relationships.

## Where to start

- `RULES.md`: the contract every audit follows, including the tripwire rule.
- Any one `SKILL.md` that matches your interest, such as `code-shape/SKILL.md`. It shows how a skill combines the rules, a registry and helper scripts.

## Connected modules
```mermaid
flowchart LR
    m_scripts_audit["scripts/audit/"]
    m_scripts["scripts/<br/>22 files"]
    m_scripts_scaffold["scripts/scaffold/<br/>10 files"]
    m_shared["shared/<br/>35 files"]
    m_scripts_audit --- m_scripts
    m_scripts_audit --- m_scripts_scaffold
    m_scripts_audit --- m_shared
    style m_scripts_audit stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_scaffold|scripts/scaffold/]] · [[boilerplate-node-backend_shared|shared/]]

## Files
- `scripts/audit/RULES.md` — Every `scripts/audit/*/SKILL.md` starts with "read this file and follow it".
- `scripts/audit/api-http/SKILL.md` — name: api-http
- `scripts/audit/api-standards.yaml` — A YAML registry of API-standards rules that two audits read. `scripts/audit/api-http/SKILL.md` judges the eight HTTP web standards, and `scripts/audit/api-style/SKILL.md` judges one style guide: Zalando, unless the API clearly leans Google AIP. The top shape (`version`, `rules`) matches `compliance-rules.yaml`, but the per-rule fields differ. Each rule points at a standard's clause, the places in the repo to inspect, and whether a known difference excuses it.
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
- `scripts/audit/owasp-asvs/asvs.yaml` — A YAML registry of OWASP ASVS 5.0.0 requirements (the backend half) that the ASVS audit skill reads. Each row holds the verbatim requirement text plus "evidence" hints that point at documentation pages describing the relevant defence. The audit re-reads each rule against the standard and decides from the code.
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
