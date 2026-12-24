---
generated_at: 2026-12-24T23:45:25.163549+00:00
model: claude-code:claude-sonnet-5-5
---

# Repository Overview

This overview is inferred from the file list and dependency graph only. Details beyond that are not verified.

## What it appears to be

A TypeScript application with a modular architecture. It ships with Docker Compose deployment, backup and restore tooling, an observability stack, and a VitePress documentation site.

- **Application code** is under `src/`, with an `infrastructure/` layer containing a logger adapter, HTTP response helpers and i18n. Shared types live in `src/types/index.ts`.
- **Modules** are documented under `docs/modules/` (`admin-key`, `notes`, `site`, `start`). `scripts/modules-on-disk.ts` is referenced by about 64 files, so module discovery on disk appears to be central.
- **Persistence** is MongoDB. `docker/mongo-entrypoint.sh`, `mongo-init.js` and `mongo-rs-init.sh` suggest a replica-set setup.
- **Tests** share helpers in `tests/support/` (`environment.ts`, `stub.ts`, `setup-test-db.ts`, `paths.ts`). The `setup-test-db.ts` helper suggests tests run against a real database.

## Main areas

| Area | Contents |
|---|---|
| `src/` | Application code. The most-connected files are `infrastructure/adapters/logger.ts` (112 dependents), `types/index.ts` (77), `infrastructure/i18n/index.ts` (56), `infrastructure/http/response.ts` (45) and `infrastructure/i18n/context.ts` (39). |
| `tests/` | Test suites plus shared support utilities. |
| `scripts/` | Repo tooling, including `modules-on-disk.ts`. |
| `compose*.yaml` | `compose.yaml` is the base. There are also `compose.override.yaml`, `compose.production.yaml` and `compose.backup-server.yaml`. |
| `docker/` | Operational scripts for deploy (`deploy.sh`, `deploy-drill.sh`, `deploy-prune.sh`, `boot-check.sh`, `ensure-deps.sh`, `dependency-drill.sh`), plus `e2e-media-rig.sh` and a `.hadolint.yaml` Dockerfile lint config. |
| `docker/backup/` | Backup, maintenance, restore-drill and server-maintenance scripts, with shared helpers in `common.sh`. |
| `docker/observability/` | Configs for Prometheus (with infra alert rules and tests), Loki (app rules), Alertmanager (templated and rendered by script), Gatus and Umami. It also has validation scripts. |
| `docker/proxy/` | Reverse-proxy config validation (`validate-configs.sh`). |
| `docs/` | VitePress site (`.vitepress/`) with `build/` (e.g. `fork-tiers.md`, `contract-fragmentation.md`), `modules/` and `operate/` (backups, restore drills, backup server, configuration, monitoring) sections. |

## Where to start reading

1. `README.md` for the project summary, then `INSTALL.md` for setup.
2. `ARCHITECTURE.md` for the design, and `CLAUDE.md` for conventions aimed at AI assistants.
3. `CONTRIBUTING.md` and `SECURITY.md` for workflow and policy.
4. `docs/index.md`, then `docs/modules/*` for the module concepts and `docs/build/*` for extension and fork guidance.
5. `docs/operate/*` for configuration, backups, restore drills and monitoring.
6. `src/infrastructure/` (logger, i18n, HTTP response) and `src/types/index.ts` for the shared building blocks most of the code depends on.
7. `tests/support/` before writing or reading tests.
