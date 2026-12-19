---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/operate/
files: 38
updated: 2026-12-19T06:40:57.156455+00:00
---

# docs/operate/

## Purpose

`docs/operate/` is the operator's handbook. It covers deploying the application, running it in production, backing it up and watching it. Most pages are step-by-step tasks (first deploy, rollback, restore, key rotation). The rest are concept and reference pages for the tools and hosting options those tasks rely on.

## Key parts

- **Entry points**: `start.md` and `configuration.md` give the overview and the settings an operator needs. `ways-to-deploy/` compares hosting options: `docker-server.md`, `container-paas.md`, `kubernetes.md`, `managed-services.md` and `shared-hosting.md`, with an `index.md`. `hosting.md` is a reference page on hosting.
- **First deploy walkthrough**: `first-deploy.md` is split into `first-deploy-staging.md`, `first-deploy-proxy-and-storage.md`, `first-deploy-monitoring.md` and `first-deploy-after-launch.md`.
- **Deploy and change management**: `deploy-and-rollback.md`, `deployment-hardening.md` (reference), `two-client-stacks.md` and `dependency-drill.md`.
- **Backups and recovery**: `backups.md`, `backup-server.md`, `backups-restoring.md` and `backups-restore-drill.md`. The tool pages `restic.md`, `rclone.md`, `garage.md` and `mongodb-database-tools.md` back these tasks.
- **Observability**: `observability-reference.md` is the overview. Concept pages cover `opentelemetry.md`, `prometheus.md`, `loki.md`, `tempo.md`, `grafana.md`, `winston.md`, `frontend-observability.md`, `gatus.md` and `health-checks.md`.
- **Account and secret operations**: `key-rotation.md` and `locked-out-account.md`.

## How it connects

The dependency graph links this module to the repository root, `docs/modules/`, `docs/reference/`, `docs/understand/` and `docs/understand/defences/`. I only checked the file list for this page, not the page contents, so I can't say which links each page makes. The graph suggests the operator pages point to the module docs, the reference docs, the conceptual `understand/` pages and the defence pages. The repository root is a dependency too. The page names suggest this means deployment and configuration files there.

## Where to start

- `start.md`: the overview of operating the system, so read it first.
- `first-deploy.md`: the walkthrough for a first deployment. It points to the staging, proxy and storage, monitoring and post-launch pages.

## Connected modules
```mermaid
flowchart LR
    m_docs_operate["docs/operate/"]
    m_docs_modules["docs/modules/<br/>22 files"]
    m_docs_reference["docs/reference/<br/>21 files"]
    m_docs_understand["docs/understand/<br/>65 files"]
    m_docs_understand_defences["docs/understand/defences/<br/>21 files"]
    m_docs_operate --- m_docs_modules
    m_docs_operate --- m_docs_reference
    m_docs_operate --- m_docs_understand
    m_docs_operate --- m_docs_understand_defences
    style m_docs_operate stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docs_modules|docs/modules/]] · [[target-repo_docs_reference|docs/reference/]] · [[target-repo_docs_understand|docs/understand/]] · [[target-repo_docs_understand_defences|docs/understand/defences/]]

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
