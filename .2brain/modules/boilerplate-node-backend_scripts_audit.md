---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: scripts/audit/
files: 27
updated: 2026-12-29T06:47:28.456930+00:00
---

# scripts/audit/

## Purpose

`scripts/audit/` holds the repository's audit suite. Each audit is a `SKILL.md` prompt that an agent follows to examine the codebase for one concern, such as API standards, compliance, test honesty or code shape. The module also holds the rule registries those audits judge against, a few TypeScript helpers that gather facts, and a tripwire that checks an audit left no stray changes behind.

## Key parts

- **Audit skills** (`*/SKILL.md`): one folder per audit. The folders are `api-http`, `api-style`, `cast-honesty`, `code-shape`, `comments`, `compliance-backend`, `compliance-frontend`, `ddd-drift`, `event-delivery`, `owasp-asvs`, `rate-limit-keys`, `reachability`, `silent-failures`, `spec-drift`, `spec-gaps`, `suite-bloat` and `test-honesty`. Each starts with "read `RULES.md` and follow it".
- **`RULES.md`**: the shared rules for every audit. Rule 6 is the tripwire.
- **Rule registries** (YAML):
  - `api-standards.yaml` is used by `api-http` (eight HTTP standards) and `api-style` (one style guide, Zalando unless the API leans Google AIP). It leaves out rules that Spectral or a test already guards.
  - `compliance-rules.yaml` is one shared registry for the backend and frontend compliance audits. Each audit filters by `responsibility` and reads only its own `evidence.<side>` hints.
  - `owasp-asvs/asvs.yaml` is the backend half of the ASVS 5.0 requirements. It is hand-edited and licensed CC BY-SA 4.0.
  - `code-shape/large-by-design.yaml` is an allowlist of files the Large Class step skips. It is currently empty.
- **Tripwire**: `check-clean.ts` snapshots one or more git repos before an audit and compares them afterwards. It reports any change outside the audit's run folder. `run-check-clean.ts` is the thin `tsx` CLI wrapper that turns the result into an exit code. The logic is kept separate so its unit test can import it.
- **Code-shape fact gathering** (`code-shape/scripts/`):
  - `shallow-candidates.ts` uses the TypeScript checker to count facts about shallow code. These include small functions with few users, pure forwarders, optional parameters no caller passes, and files with one or two importers. It only counts, and the audit makes the verdicts.
  - `generate-shallow-candidates.ts` is the CLI (`npm run audit:shallow`) that writes `shallow.json` to the report folder.
- **Test-honesty candidates**: `test-honesty/eslint.candidates.config.ts` is a report-only ESLint config that lists tests with only weak assertions. It is not part of the lint gate and runs only through `npm run audit:test-candidates`.

## How it connects

- It sits under `scripts/` and is run through npm scripts defined at the repository root (`audit:shallow`, `audit:test-candidates`). The `code-shape` helper builds a TypeScript program for the whole repo.
- The dependency graph links it to `shared/` and `src/infrastructure/http/`. The API audits (`api-http`, `api-style`) check HTTP behavior and rules that appear to be implemented there. The listed evidence does not show the exact import or file relationship.

## Where to start

- `RULES.md`: the contract every audit follows, including the tripwire rule.
- `code-shape/SKILL.md`: a representative audit that combines a skill prompt, an allowlist and generated fact files. Read `check-clean.ts` after it to see how the tripwire works.

## Connected modules
```mermaid
flowchart LR
    m_scripts_audit["scripts/audit/"]
    m_scripts["scripts/<br/>77 files"]
    m_shared["shared/<br/>35 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_scripts_audit --- m_scripts
    m_scripts_audit --- m_shared
    m_scripts_audit --- m_src_infrastructure_http
    style m_scripts_audit stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_shared|shared/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]]

## Files
- `scripts/audit/RULES.md` — Every `scripts/audit/*/SKILL.md` starts with "read this file and follow it".
- `scripts/audit/api-http/SKILL.md` — name: api-http
- `scripts/audit/api-standards.yaml` — A rule registry for API-standards audits. Two audits read it: `api-http` judges the eight HTTP web standards (RFCs plus idempotency-key and ratelimit-headers). `api-style` judges one style guide, which is Zalando unless the API clearly leans Google AIP. It has the same top shape as `compliance-rules.yaml` (`version`, `rules`), but each rule carries different fields. Rules that Spectral or a test already guards are deliberately left out.
- `scripts/audit/api-style/SKILL.md` — name: api-style
- `scripts/audit/cast-honesty/SKILL.md` — name: cast-honesty
- `scripts/audit/check-clean.ts` — The audit "tripwire" (rule 6 of `scripts/audit/RULES.md`). It snapshots the state of one or more git repos before an audit and compares it afterwards, reporting anything that changed outside the audit's own run folder. The logic lives here, apart from the CLI wrapper, so its unit test can import it without running it.
- `scripts/audit/code-shape/SKILL.md` — name: code-shape
- `scripts/audit/code-shape/large-by-design.yaml` — An allowlist of files that the code-shape audit's Large Class step should skip because they are large on purpose. Each entry records a repo-relative path and the reason one job needs that many lines. It currently has no entries.
- `scripts/audit/code-shape/scripts/generate-shallow-candidates.ts` — A CLI entry script (`npm run audit:shallow -- --out <dir> [path...]`) that builds a TypeScript program for the whole repo, runs `findShallowCandidates` over a chosen scope, and writes the result to `<out>/shallow.json` in the audit's report folder. It is kept separate from `./shallow-candidates.ts` so that module's unit test can import the counting logic without triggering this script's side effects.
- `scripts/audit/code-shape/scripts/shallow-candidates.ts` — Computes the raw facts the `code-shape` audit uses to judge shallow code: small functions with one or two users, pure forwarders, optional parameters no caller passes, and files with one or two importers. It only counts; every verdict belongs to the audit. It uses the TypeScript checker rather than text search, so import aliases, re-exports, `obj.fn` reads off `{ fn }` objects, and destructured names resolve to the single function they name. Self-calls are not uses.
- `scripts/audit/comments/SKILL.md` — name: comments
- `scripts/audit/compliance-backend/SKILL.md` — name: compliance-backend
- `scripts/audit/compliance-frontend/SKILL.md` — name: compliance-frontend
- `scripts/audit/compliance-rules.yaml` — A single shared registry of compliance rules (legal, consumer protection, data security, AI governance, IP) used by the backend and frontend compliance audits. Each audit prompt filters rules by `responsibility` and evaluates only its own `evidence.<side>` hints. The file lives in one place so both audits read the same copy.
- `scripts/audit/ddd-drift/SKILL.md` — name: ddd-drift
- `scripts/audit/event-delivery/SKILL.md` — name: event-delivery
- `scripts/audit/owasp-asvs/SKILL.md` — name: owasp-asvs
- `scripts/audit/owasp-asvs/asvs.yaml` — The backend half of the OWASP ASVS 5.0 rule registry. It lists the ASVS 5.0.0 requirements that the audit skill checks the codebase against. Each row holds the requirement text, copied verbatim from the official CSV, plus "evidence" hints that point to the docs pages describing the relevant defences. It was generated once on 2026-11-25 and has been edited by hand since, because there is no generator to re-run. The file is a separate work under CC BY-SA 4.0, and the licence covers this file alone.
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
