---
generated_at: 2026-12-19T06:40:03.714938+00:00
model: claude-code:claude-sonnet-5-5
---

# Repository Overview

This appears to be a TypeScript backend application. It is organized into feature modules on a shared infrastructure layer. It ships with Docker-based deployment, backup, and observability tooling and a VitePress documentation site. This page is inferred from the file list and dependency graph, so details beyond that are unverified.

## Main areas

**Application code (`src/`)**
- `src/modules/<name>/` holds feature modules. `src/modules/users/tests/factories.ts` shows that tests live inside each module. `docs/modules/access.md` indicates at least an "access" module is documented.
- `src/infrastructure/` holds shared plumbing:
  - `adapters/logger.ts`, imported by about 200 files.
  - `http/response.ts`, the HTTP response helper, imported by about 164 files.
  - `i18n/`, which handles internationalization.
- `src/types/index.ts` holds shared types and is the most connected file (263 dependents).

**Tests (`tests/support/`)**
- Shared helpers include `setup-test-db.ts`, `environment.ts`, `http.ts`, `api.ts` and `stub.ts`.
- They suggest tests run against a real database and call the API over HTTP.

**Container and ops tooling (`compose*.yaml`, `docker/`)**
- `compose.yaml`, `compose.override.yaml`, `compose.production.yaml` and `compose.backup-server.yaml` define the environments.
- MongoDB setup is in `docker/mongo-entrypoint.sh`, `mongo-init.js` and `mongo-rs-init.sh`. The `mongo-rs-init.sh` name suggests a replica set.
- `docker/deploy*.sh`, `boot-check.sh` and `ensure-deps.sh` cover deployment and startup checks.
- `docker/backup/` has backup, maintenance and restore-drill scripts.
- Several `*-drill.sh` scripts and `drill-lib.sh` suggest routine rehearsal of deploy, dependency and restore procedures.
- `docker/observability/` holds config for:
  - Prometheus, with alert rules and rule tests.
  - Loki, with app and Faro rules.
  - Tempo.
  - an OpenTelemetry collector.
  - Grafana datasources and dashboards.
  - Alertmanager, with a render script and route tests.
  - Gatus, for status checks.
  - Umami, for analytics.
  - `validate-configs.sh`, which checks these configs.
- `docker/proxy/validate-configs.sh` validates the reverse-proxy config.
- `docker/.hadolint.yaml` configures Dockerfile linting.

**Documentation**
- Root docs are `README.md`, `ARCHITECTURE.md`, `INSTALL.md`, `CONTRIBUTING.md`, `SECURITY.md` and `CLAUDE.md`.
- `docs/` is a VitePress site (`docs/.vitepress/`, with a Mermaid diagram component). Per-module pages are under `docs/modules/`.

## How the pieces relate

- Modules in `src/modules/` build on `src/infrastructure/` (logging, HTTP responses, i18n) and `src/types`.
- Tests reuse `tests/support/` helpers and per-module factories.
- The compose files and `docker/` scripts package, deploy, back up and monitor the application.
- `docs/` describes all of the above.

## Where to start reading

1. `README.md`, then `ARCHITECTURE.md`, for the overall design.
2. `INSTALL.md` and `CONTRIBUTING.md` for setup and workflow. `CLAUDE.md` has guidance for AI assistants.
3. `docs/modules/*.md`, then the matching `src/modules/<name>/`, for a feature area.
4. `src/infrastructure/` and `src/types/index.ts` for shared conventions.
5. `tests/support/` and a module's `tests/factories.ts` to see how tests are written.
6. `compose.yaml` and `docker/` for how the stack is run, deployed, backed up and observed.
