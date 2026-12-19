---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: scripts/audit/
files: 29
updated: 2026-12-19T06:42:14.155549+00:00
---

# scripts/audit/

## Purpose

`scripts/audit/` holds the repository's audit tooling. Each audit is a `SKILL.md` prompt that an agent follows to judge the code against a standard. The directory also holds the rule registries those prompts read, and a few TypeScript helpers that gather facts the audits need or guard their runs. The helpers only count, compare or report. Verdicts belong to the audit prompts.

## Key parts

- **`RULES.md`**: the shared rules. Every `*/SKILL.md` starts by telling the agent to read this file and follow it. Rule 6 is the "tripwire".
- **Audit skills** (one folder each, each with a `SKILL.md`):
  - Code and tests: `code-shape`, `comments`, `silent-failures`, `suite-bloat`, `test-honesty`, `cast-honesty`, `reachability`.
  - Design and spec: `ddd-drift`, `spec-drift`, `spec-gaps`, `event-delivery`, `rate-limit-keys`.
  - Standards and compliance: `api-http`, `api-style`, `compliance-backend`, `compliance-frontend`, `owasp-asvs`.
- **Rule registries (YAML)**:
  - `compliance-rules.yaml` is shared by the backend and frontend compliance audits. Each audit filters rules by `responsibility` and reads only its own `evidence.<side>` hints.
  - `api-standards.yaml` serves two audits: one judges the eight HTTP web standards, and the other judges one style guide (Zalando, or Google AIP if the API leans that way).
  - `owasp-asvs/asvs.yaml` holds the OWASP ASVS 5.0.0 backend requirements. Each row pairs the verbatim requirement with pointers to the project docs pages that describe the defence. It has been hand-edited since it was first generated.
  - `code-shape/large-by-design.yaml` lists files that are intentionally large. The Large Class step skips them.
- **Fact-gathering helpers**:
  - `code-shape/scripts/shallow-candidates.ts` uses the TypeScript checker to count usage facts: small functions with few users, pure forwarders, unused optional parameters, and files with one or two importers.
  - `generate-shallow-candidates.ts` is the CLI wrapper. It is run as `npm run audit:shallow` and writes `shallow.json` into the report folder.
  - `test-honesty/eslint.candidates.config.ts` is a report-only ESLint config that lists tests whose assertions are all weak. It runs through `npm run audit:test-candidates` and is not part of the lint gate.
- **Run guards and checks**:
  - `check-clean.ts` snapshots one or more git repos before an audit and compares them afterwards. It reports any change outside the audit's own run folder.
  - `run-check-clean.ts` is the thin CLI wrapper around it.
  - `tier-parity/tier-parity.ts` checks that files outside `src/modules/` match across fork tiers, except where a tier-parity config names a reason. `run-tier-parity.ts` runs it with `npm run audit:tier-parity`. It only reports and exits 0 whatever it finds.

## How it connects

- The `audit:*` npm scripts in the repository root (`/`) run the TypeScript helpers.
- `owasp-asvs/asvs.yaml` points at the project docs pages that describe each defence, so audits can check code against what `docs/understand/` documents.
- The `ddd-drift` audit cites the tier-parity check.
- The helpers sit among the other tooling in `scripts/`.
- The `tier-parity` file notes that the paired frontend carries a byte-identical copy.
- The graph also links this module to `shared/` and `src/infrastructure/adapters/`. The audits inspect that code, but the provided evidence does not show a specific import or interface.

## Where to start

- `scripts/audit/RULES.md`: the rules every audit follows, including the tripwire.
- One `SKILL.md`, such as `code-shape/SKILL.md`: it shows how a prompt, its registry and its helper script fit together.

## Connected modules
```mermaid
flowchart LR
    m_scripts_audit["scripts/audit/"]
    m_docs_understand["docs/understand/<br/>65 files"]
    m_scripts["scripts/<br/>93 files"]
    m_shared["shared/<br/>26 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_scripts_audit --- m_docs_understand
    m_scripts_audit --- m_scripts
    m_scripts_audit --- m_shared
    m_scripts_audit --- m_src_infrastructure_adapters
    style m_scripts_audit stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docs_understand|docs/understand/]] · [[target-repo_scripts|scripts/]] · [[target-repo_shared|shared/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]]

## Files
- `scripts/audit/RULES.md` — Every `scripts/audit/*/SKILL.md` starts with "read this file and follow it".
- `scripts/audit/api-http/SKILL.md` — name: api-http
- `scripts/audit/api-standards.yaml` — A rule registry for API-standards audits. Two audits read it: one judges the eight HTTP web standards, and the other judges one style guide (Zalando, unless the API clearly leans Google AIP). It has the same top shape as the compliance rules registry (`version`, `rules`), but the per-rule fields differ.
- `scripts/audit/api-style/SKILL.md` — name: api-style
- `scripts/audit/cast-honesty/SKILL.md` — name: cast-honesty
- `scripts/audit/check-clean.ts` — The audit "tripwire" (rule 6 of `scripts/audit/RULES.md`). It snapshots the state of one or more git repos before an audit and compares it afterwards, reporting anything that changed outside the audit's own run folder. The logic lives here, apart from the CLI wrapper, so its unit test can import it without running it.
- `scripts/audit/code-shape/SKILL.md` — name: code-shape
- `scripts/audit/code-shape/large-by-design.yaml` — An allowlist of files that are intentionally large. The code-shape audit's Large Class step skips every file listed here. The header comment sets the rule for adding entries: add one only after the audit has named the file's jobs and found a single one.
- `scripts/audit/code-shape/scripts/generate-shallow-candidates.ts` — A CLI entry script (`npm run audit:shallow -- --out <dir> [path...]`) that builds a TypeScript program for the whole repo, runs `findShallowCandidates` over a chosen scope, and writes the result to `<out>/shallow.json` in the audit's report folder. It is kept separate from `./shallow-candidates.ts` so that module's unit test can import the counting logic without triggering this script's side effects.
- `scripts/audit/code-shape/scripts/shallow-candidates.ts` — Computes the raw facts the `code-shape` audit uses to judge shallow code: small functions with one or two users, pure forwarders, optional parameters no caller passes, and files with one or two importers. It only counts; every verdict belongs to the audit. It uses the TypeScript checker rather than text search, so import aliases, re-exports, `obj.fn` reads off `{ fn }` objects, and destructured names resolve to the single function they name. Self-calls are not uses.
- `scripts/audit/comments/SKILL.md` — name: comments
- `scripts/audit/compliance-backend/SKILL.md` — name: compliance-backend
- `scripts/audit/compliance-frontend/SKILL.md` — name: compliance-frontend
- `scripts/audit/compliance-rules.yaml` — A shared registry of compliance rules used by the backend and frontend compliance audits. Each audit prompt filters rules by `responsibility` and evaluates only its own `evidence.<side>` hints. The file lives in one place, and the frontend audit reads this copy.
- `scripts/audit/ddd-drift/SKILL.md` — name: ddd-drift
- `scripts/audit/event-delivery/SKILL.md` — name: event-delivery
- `scripts/audit/owasp-asvs/SKILL.md` — name: owasp-asvs
- `scripts/audit/owasp-asvs/asvs.yaml` — A YAML registry of OWASP ASVS 5.0.0 requirements (the backend half) used by the audit skill at `scripts/audit/owasp-asvs/SKILL.md`. Each row pairs a verbatim ASVS requirement with pointers to the project's docs pages that describe the defence. This lets an audit check the code against each requirement. The text was generated once from the official v5.0.0 CSV on 2026-11-25 and has been edited by hand since. There is no generator to re-run.
- `scripts/audit/rate-limit-keys/SKILL.md` — name: rate-limit-keys
- `scripts/audit/reachability/SKILL.md` — name: reachability
- `scripts/audit/run-check-clean.ts` — Executable command-line entry point (`#!/usr/bin/env tsx`) for the audit tripwire (rule 6 of the audit rules). It is a thin wrapper that passes command-line arguments to the real logic in `check-clean.ts` and uses the result as the process exit code.
- `scripts/audit/silent-failures/SKILL.md` — name: silent-failures
- `scripts/audit/spec-drift/SKILL.md` — name: spec-drift
- `scripts/audit/spec-gaps/SKILL.md` — name: spec-gaps
- `scripts/audit/suite-bloat/SKILL.md` — name: suite-bloat
- `scripts/audit/test-honesty/SKILL.md` — name: test-honesty
- `scripts/audit/test-honesty/eslint.candidates.config.ts` — A report-only ESLint flat config for the `test-honesty` audit. It lists every `it(...)`/`test(...)` whose assertions are all weak (e.g. only `toBeDefined`). It is not part of the lint gate, because it yields about 113 hits for about 6 real findings. It is run only by `npm run audit:test-candidates`.
- `scripts/audit/tier-parity/run-tier-parity.ts` — Command-line entry point for the tier-parity check, run with `npm run audit:tier-parity` from the repo root. It prints the differences between neighbouring tiers that the tier-parity config does not explain. It is a report only: it exits 0 whatever it finds.
- `scripts/audit/tier-parity/tier-parity.ts` — Checks that the files outside `src/modules/` are the same on every fork tier, except for differences that a tier-parity config file names with a reason. It only reports. It never edits a branch. It is run by `npm run audit:tier-parity` and cited by the ddd-drift audit. The file notes that the paired frontend carries a byte-identical copy.

---
[[target-repo_INDEX|← target-repo index]]
