---
generated_at: 2026-12-14T14:20:27.703025+00:00
model: claude-code:claude-sonnet-5-5
---

# Repository Overview

This is a TypeScript backend application organised into feature modules. It ships with a Docker Compose deployment stack and a VitePress documentation site. This is inferred from file names and the dependency graph only, so the app's actual product purpose isn't stated in the evidence. Check `README.md` for that.

## Main areas

| Area | What the evidence shows |
|---|---|
| `src/modules/<name>/` | Feature modules, e.g. `users`, with module-local `tests/` and `factories.ts`. `docs/modules/access.md` suggests an `access` module as well. |
| `src/infrastructure/` | Shared infrastructure: `adapters/logger.ts`, `http/response.ts` and `i18n/index.ts`. Each is imported by 120–200 files. |
| `src/types/index.ts` | Shared types. It is the most connected file in the graph (263 files). |
| `tests/support/` | Shared test helpers: `setup-test-db.ts`, `environment.ts`, `http.ts`, `api.ts`, `stub.ts`. Tests appear to use a real test database, via `setup-test-db.ts`. |
| `docs/` | VitePress site (`docs/.vitepress/`) with per-module pages under `docs/modules/`. It supports Mermaid diagrams. |
| `compose*.yaml` | Base, override, production and backup-server Compose files. |
| `docker/` | Operational scripts and configs, listed below. |

### `docker/` contents

- **MongoDB:** `mongo-entrypoint.sh`, `mongo-init.js` and `mongo-rs-init.sh` handle replica-set setup.
- **Deploy:** `deploy.sh`, `deploy-prune.sh`, `deploy-drill.sh`, `boot-check.sh`, `ensure-deps.sh` and `dependency-drill.sh`.
- **Backup:** `docker/backup/` holds backup, restore-drill, maintenance and entrypoint scripts, plus server-side maintenance.
- **Observability:** `docker/observability/` holds config and tests for:
  - Prometheus (alert rules, scrape configs)
  - Loki, including Faro frontend rules
  - Tempo
  - an OpenTelemetry collector
  - Alertmanager
  - Grafana
  - Gatus
  - Umami
- **Proxy:** `docker/proxy/validate-configs.sh` validates the proxy configs.
- **Lint:** `docker/.hadolint.yaml`.

## How the pieces relate

Feature modules in `src/modules/` build on the shared `src/infrastructure/` layer (logging, HTTP responses, i18n) and the types in `src/types`. Tests in each module use the shared helpers in `tests/support/`. The `docker/` scripts and Compose files package and deploy the app, and add backups and observability around it. `docs/` documents the modules and architecture.

## Where to start reading

1. `README.md`, then `INSTALL.md` for setup.
2. `ARCHITECTURE.md` for the design overview.
3. `CLAUDE.md` and `CONTRIBUTING.md` for conventions and workflow.
4. `docs/index.md` and `docs/modules/*.md` for per-module documentation.
5. `src/types/index.ts` and `src/infrastructure/` for the shared foundations most code depends on.
6. `src/modules/users/` as a sample module, including its tests and `factories.ts`.
7. `compose.yaml` and `docker/deploy.sh` for how it runs and deploys.
8. `SECURITY.md` for the security policy.
