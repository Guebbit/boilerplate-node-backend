---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/operate/
files: 38
updated: 2026-12-14T14:21:02.937526+00:00
---

# docs/operate/

## Purpose

`docs/operate/` is the operator's handbook. It covers how to deploy the application, configure it, observe it, back it up, and recover it. It mixes concept pages (what a tool is and how it is used here), task pages (step-by-step procedures), and reference pages (lookup material).

## Key parts

- **Entry points**: `start.md` and `hosting.md` orient the reader. `configuration.md` covers how the system is configured.
- **Choosing a deployment** (`ways-to-deploy/`): an `index.md` plus one page per target: `docker-server.md`, `container-paas.md`, `kubernetes.md`, `managed-services.md` and `shared-hosting.md`.
- **First deploy walkthrough**: `first-deploy.md` and its parts: `first-deploy-staging.md`, `first-deploy-proxy-and-storage.md`, `first-deploy-monitoring.md` and `first-deploy-after-launch.md`.
- **Ongoing deploys and hardening**: `deploy-and-rollback.md`, `deployment-hardening.md`, `two-client-stacks.md` and `dependency-drill.md`.
- **Backups and restore**: task pages `backups.md`, `backup-server.md`, `backups-restoring.md` and `backups-restore-drill.md`. Tool concept pages `restic.md`, `rclone.md`, `garage.md` and `mongodb-database-tools.md`.
- **Observability**: `observability-reference.md`, `health-checks.md`, `frontend-observability.md` and `opentelemetry.md`. Tool pages `prometheus.md`, `grafana.md`, `loki.md`, `tempo.md`, `gatus.md` and `winston.md`.
- **Incident and security tasks**: `key-rotation.md` and `locked-out-account.md`.

## How it connects

The graph links this module to `docs/modules/`, `docs/reference/` and `docs/understand/`. These links are taken from the dependency graph. I did not read the page contents, so the exact cross-references are unconfirmed. Presumably the operate pages point to module docs for the components being run, to reference docs for lookup detail, and to the understand docs for background concepts.

## Where to start

- `start.md`: the concept-level entry point for operating the system.
- `ways-to-deploy/index.md`: helps you choose a deployment target before following `first-deploy.md`.

## Connected modules
```mermaid
flowchart LR
    m_docs_operate["docs/operate/"]
    m_docs_modules["docs/modules/<br/>22 files"]
    m_docs_reference["docs/reference/<br/>21 files"]
    m_docs_understand["docs/understand/<br/>65 files"]
    m_docs_operate --- m_docs_modules
    m_docs_operate --- m_docs_reference
    m_docs_operate --- m_docs_understand
    style m_docs_operate stroke-width:3px
```

[[target-repo_docs_modules|docs/modules/]] · [[target-repo_docs_reference|docs/reference/]] · [[target-repo_docs_understand|docs/understand/]]

## Files
- `docs/operate/backup-server.md` — type: task
- `docs/operate/backups-restore-drill.md` — type: task
- `docs/operate/backups-restoring.md` — type: task
- `docs/operate/backups.md` — type: task
- `docs/operate/configuration.md` — type: concept
- `docs/operate/dependency-drill.md` — type: task
- `docs/operate/deploy-and-rollback.md` — type: task
- `docs/operate/deployment-hardening.md` — type: reference
- `docs/operate/first-deploy-after-launch.md` — type: task
- `docs/operate/first-deploy-monitoring.md` — type: task
- `docs/operate/first-deploy-proxy-and-storage.md` — type: task
- `docs/operate/first-deploy-staging.md` — type: task
- `docs/operate/first-deploy.md` — type: task
- `docs/operate/frontend-observability.md` — type: concept
- `docs/operate/garage.md` — type: concept
- `docs/operate/gatus.md` — type: concept
- `docs/operate/grafana.md` — type: concept
- `docs/operate/health-checks.md` — type: concept
- `docs/operate/hosting.md` — type: reference
- `docs/operate/key-rotation.md` — type: task
- `docs/operate/locked-out-account.md` — type: task
- `docs/operate/loki.md` — type: concept
- `docs/operate/mongodb-database-tools.md` — type: concept
- `docs/operate/observability-reference.md` — type: reference
- `docs/operate/opentelemetry.md` — type: concept
- `docs/operate/prometheus.md` — type: concept
- `docs/operate/rclone.md` — type: concept
- `docs/operate/restic.md` — type: concept
- `docs/operate/start.md` — type: concept
- `docs/operate/tempo.md` — type: concept
- `docs/operate/two-client-stacks.md` — type: task
- `docs/operate/ways-to-deploy/container-paas.md` — type: concept
- `docs/operate/ways-to-deploy/docker-server.md` — type: concept
- `docs/operate/ways-to-deploy/index.md` — type: concept
- `docs/operate/ways-to-deploy/kubernetes.md` — type: concept
- `docs/operate/ways-to-deploy/managed-services.md` — type: concept
- `docs/operate/ways-to-deploy/shared-hosting.md` — type: concept
- `docs/operate/winston.md` — type: concept

---
[[target-repo_INDEX|← target-repo index]]
