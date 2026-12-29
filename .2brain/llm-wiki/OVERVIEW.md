---
generated_at: 2026-12-29T06:46:51.815649+00:00
model: claude-code:claude-sonnet-5-5
---

# Repository Overview

This appears to be a TypeScript backend service. Its HTTP API is organised into domain modules (for example `users`). It is deployed with Docker Compose, and it has a large test suite and a set of automated audit and CI tooling around it. This overview is inferred from file names and the dependency graph. I haven't read the file contents.

## What the evidence shows

- **Application code lives in `src/`.**
  - `src/modules/<name>/` holds domain modules. Each has its own `repository.ts`, `tests/` and `tests/factories.ts`. `src/modules/users/` is the most heavily referenced.
  - `src/infrastructure/` holds shared adapters and plumbing: `adapters/logger.ts`, `http/response.ts` and `i18n/index.ts`.
  - `src/types/index.ts` is the most connected file, linked to 277 files.
- **Tests are extensive.** Shared helpers are in `tests/support/`: `setup-test-db.ts`, `environment.ts`, `http.ts` and `api.ts`. Several Jest configs split the suites: default, `broker`, `mutation`, `replicas` and `storage`. The names suggest tests against a real database, a message broker, storage, and database replicas, plus mutation testing.
- **API and event contracts are generated or validated.**
  - `orval.config.ts` points to generated API clients.
  - `scripts/contracts/` includes AsyncAPI bundling, breaking-change checks and webhook events, plus alert-rule assembly.
- **Deployment uses Compose.** The files are `compose.yaml`, `compose.override.yaml`, `compose.production.yaml` and `compose.backup-server.yaml`.
- **Quality and CI tooling is in `scripts/`.**
  - `scripts/audit/` holds audit "skills" (each a `SKILL.md`) and rule files. Topics include API style, OWASP ASVS, spec drift, test honesty, silent failures, DDD drift, rate-limit keys and event delivery.
  - `scripts/ci/` holds workflow checks, licence checks, image-scan reports, schedule watchdogs and timeout-headroom checks.
  - `scripts/cli.ts` is a CLI entry point for these scripts.
  - `eslint.config.ts` and `knip.config.ts` handle linting and unused-code detection.

## Where to start reading

1. `README.md`, then `INSTALL.md` for setup.
2. `ARCHITECTURE.md` for the intended structure, and `CLAUDE.md` for conventions aimed at AI assistants.
3. `CONTRIBUTING.md` and `SECURITY.md` for process and security policy.
4. `package.json` for the available scripts and dependencies.
5. `src/types/index.ts`, `src/infrastructure/http/response.ts` and `src/infrastructure/adapters/logger.ts` for the shared foundations that most files depend on.
6. `src/modules/users/` as a representative module, with its tests and factories.
7. `tests/support/` for how tests are set up.
8. `scripts/audit/RULES.md` for the audit rules that apply to the codebase.
