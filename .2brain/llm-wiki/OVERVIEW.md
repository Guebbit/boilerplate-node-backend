---
generated_at: 2026-12-14T09:35:38.432800+00:00
model: claude-code:claude-sonnet-5-5
---

# Repository Overview

This is a TypeScript application, with its operations tooling and documentation kept in the same repository. The evidence suggests a modular server-side app backed by MongoDB, deployed with Docker Compose. It is inferred from file names only, so confirm details in the README.

## Main areas

| Area | What it contains |
|---|---|
| `src/` | Application code. Shared pieces include `src/infrastructure/adapters/logger.ts` (the most connected file, 112 links), `src/infrastructure/http/response.ts`, `src/infrastructure/i18n/index.ts` and `src/types/index.ts`. |
| Modules | Feature modules are documented in `docs/modules/` (`admin-key`, `notes`, `site`, `start`). `scripts/modules-on-disk.ts` is linked from 64 files, so it appears to be the helper that discovers modules on disk. |
| `tests/` | Shared test support is `tests/support/environment.ts`, `stub.ts`, `setup-test-db.ts` and `paths.ts`. Unit tests live under `tests/unit/`, including `scripts/mutation/ci/waves.test.ts`, which points to mutation testing run in CI in "waves". |
| `docker/` and `compose*.yaml` | Compose files cover base, override, production and a separate backup server. `docker/` holds the deploy scripts (`deploy.sh`, `deploy-prune.sh`) and the Mongo setup (`mongo-entrypoint.sh`, `mongo-rs-init.sh`, `mongo-init.js`). It also holds the boot check, the e2e media rig and Hadolint config. |
| `docker/backup/` | Backup, maintenance and restore-drill scripts. |
| `docker/observability/` | Prometheus, Loki, Alertmanager and Gatus configs, the Umami init script, alert rules with their tests, and config validators. |
| Drills | `deploy-drill.sh`, `dependency-drill.sh`, `restore-drill.sh` and `drill-lib.sh` suggest scripted rehearsals of deploys, dependency handling and restores. |
| `docs/` | A VitePress site (`docs/.vitepress/`, with a Mermaid diagram component). `docs/operate/` is the operations section and covers backups, restore, the backup server, configuration, dependency drills, deploy and rollback, and monitoring. |

## How the pieces relate

- Application modules sit on shared infrastructure for logging, HTTP responses, i18n and types.
- Tests share common support code for environment setup, stubs and a test database.
- The `docker/` scripts and Compose files deploy and run the app. The observability and backup tooling surrounds that deployment, and the `docs/operate/` pages describe those procedures.

## Where to start reading

1. `README.md`, then `INSTALL.md` for setup.
2. `ARCHITECTURE.md` for the design overview.
3. `CLAUDE.md` and `CONTRIBUTING.md` for conventions and workflow.
4. `src/infrastructure/` and `src/types/index.ts` for the shared foundations that most files depend on.
5. `docs/modules/*.md` for individual feature modules.
6. `docs/operate/` and `compose.yaml` for deployment, backups and monitoring.
7. `SECURITY.md` for security policy.
