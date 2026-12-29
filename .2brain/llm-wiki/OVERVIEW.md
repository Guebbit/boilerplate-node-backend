---
generated_at: 2026-12-29T05:36:33.062304+00:00
model: claude-code:claude-sonnet-5-5
---

# Repository Overview

This repository looks like a TypeScript backend service. It has an HTTP API, event delivery with webhooks, and a message broker. It also has i18n, authorization, rate limiting, and database-backed storage. It ships with a large set of repo-health tooling for audits, CI, contracts and mutation testing. This overview is inferred from file names and the dependency graph only. I haven't read the file contents.

## Main areas

- **`src/`** is the application code. The graph shows shared building blocks:
  - `src/infrastructure/adapters/logger.ts` is the most-connected file, with 107 dependents.
  - `src/types/index.ts` holds shared types.
  - `src/infrastructure/i18n/index.ts` handles internationalization.
  - `src/infrastructure/http/response.ts` is the HTTP response helper.
  - The `infrastructure` folder name, together with an audit skill called `ddd-drift`, suggests a domain-driven layout with adapters.
- **`tests/`** holds the tests, which depend heavily on shared helpers in `tests/support/`:
  - `environment.ts`
  - `stub.ts`
  - `setup-test-db.ts`
  - `paths.ts`

  There are separate Jest configs for the default, broker, replicas, storage and mutation suites. Unit tests for the mutation tooling live under `tests/unit/scripts/mutation/`.
- **`scripts/`** is the tooling layer:
  - `scripts/cli.ts` looks like a CLI entry point.
  - `scripts/audit/` holds audit "skills" (`SKILL.md` files) and rule files such as `RULES.md`, `api-standards.yaml`, `compliance-rules.yaml` and `asvs.yaml`. They cover API style, code shape, cast honesty, test honesty, silent failures, spec drift, reachability, OWASP ASVS and compliance. `check-clean.ts` and `run-check-clean.ts` also sit here.
  - `scripts/ci/` has CI helpers: workflow checks, image-scan reports, licence checks, a schedule watchdog and timeout headroom.
  - `scripts/contracts/` contains AsyncAPI bundling, breaking-change detection, a Zod emitter and authorization assembly.
  - `scripts/modules-on-disk.ts` connects to 63 files, so it is a widely shared helper.
- **Build and quality config** includes `package.json`, `eslint.config.ts`, `knip.config.ts` (unused-code detection) and `orval.config.ts` (API client generation).
- **Deployment** is defined in `compose.yaml`, `compose.override.yaml`, `compose.production.yaml` and `compose.backup-server.yaml`.

## Where to start reading

1. `README.md`, then `INSTALL.md` for setup.
2. `ARCHITECTURE.md` for the intended structure.
3. `CLAUDE.md` and `CONTRIBUTING.md` for conventions and workflow. `scripts/audit/RULES.md` has the audit rules.
4. `SECURITY.md` for security policy.
5. `package.json` for the available scripts, then `scripts/cli.ts`.
6. In code, start with `src/types/index.ts`, `src/infrastructure/adapters/logger.ts` and `src/infrastructure/http/response.ts`. Most of the codebase depends on them.
7. In tests, read `tests/support/` first.
