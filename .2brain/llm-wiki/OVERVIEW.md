---
generated_at: 2026-12-19T04:51:41.265333+00:00
model: claude-code:claude-sonnet-5-5
---

# Repository Overview

This repository is a self-hosted, containerized application with a TypeScript backend, a module-based architecture, and extensive operations tooling. It is documented through a VitePress site. This overview is inferred from file names and the dependency graph, so details should be checked against the sources listed below.

## What it appears to be

- **Application code** is in `src/`, with a `src/infrastructure/` layer (adapters, HTTP, i18n) and shared types in `src/types/`.
- **Feature modules** are documented under `docs/modules/` (for example `admin-key`, `notes`, `site`, `start`). `scripts/modules-on-disk.ts` is one of the most connected files, which suggests modules are discovered from disk and checked against the docs.
- **Operations** are covered in depth: Docker Compose stacks, deploy and rollback, backups, restore drills, a dependency drill, and observability. The observability configs include Prometheus, Loki, Alertmanager, Gatus and Umami.
- **Tests** are in `tests/`, with shared helpers in `tests/support/` (environment, stubs, test DB setup, paths). There is also mutation-testing tooling under `tests/unit/scripts/mutation/ci/`.

## Main areas

| Area | Contents |
|---|---|
| `src/` | Application source. The most connected files are `infrastructure/adapters/logger.ts` (112 files), `types/index.ts`, `infrastructure/i18n/index.ts` and `infrastructure/http/response.ts`. |
| `tests/` | Unit and other tests. The most used helpers are `support/environment.ts`, `support/stub.ts`, `support/setup-test-db.ts` and `support/paths.ts`. |
| `scripts/` | Repository tooling, such as `modules-on-disk.ts`. |
| `docker/` | Operational shell scripts and configs: `deploy.sh`, `deploy-drill.sh`, `deploy-prune.sh`, `boot-check.sh`, `ensure-deps.sh` and `e2e-media-rig.sh`. It also holds the Mongo init and replica-set scripts, `backup/` (backup, restore drill, maintenance), `observability/` (configs, rules, validators) and `proxy/validate-configs.sh`. |
| `compose*.yaml` | Compose files for the base, override, production and backup-server setups. |
| `docs/` | VitePress site (`.vitepress/` with Mermaid diagram support) with `modules/` and `operate/` sections. The operate pages cover backups, restoring, the backup server, configuration, deploy and rollback, and monitoring. |

## How the parts relate

- The source code shares the logger, types, i18n and HTTP response helpers across modules.
- Tests share the `tests/support/` helpers.
- The Docker scripts and Compose files handle deployment, backup and monitoring. The `docs/operate/` pages describe them, and the drill scripts (`drill-lib.sh`, `restore-drill.sh`, `dependency-drill.sh`, `deploy-drill.sh`) exercise those procedures.

## Where to start reading

1. `README.md` for the project summary, then `INSTALL.md` for setup.
2. `ARCHITECTURE.md` for the structure. `CLAUDE.md` and `CONTRIBUTING.md` give conventions and workflow guidance for contributors and AI agents.
3. `docs/index.md`, then `docs/modules/*` for the feature modules.
4. `src/infrastructure/` and `src/types/index.ts` for the shared foundations.
5. `docs/operate/*` and `compose.yaml` for running, deploying and backing up the system.
6. `SECURITY.md` for security policy.
