---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/operate/
files: 34
updated: 2026-12-14T09:36:10.949969+00:00
---

# docs/operate/

## Purpose

`docs/operate/` is the operations section of the documentation. It covers how to deploy, configure, monitor, back up, and maintain the application in production. It mixes step-by-step task guides (first deploy, deploy and rollback, restore drills, key rotation) with concept pages for the tools involved (Garage, Gatus, Loki, Prometheus, restic, and others) and reference pages on hosting and hardening.

## Key parts

- **Getting started and choosing a deployment path**
  - `start.md` is the entry concept page for the section.
  - `ways-to-deploy/` compares options: `docker-server.md`, `container-paas.md`, `kubernetes.md`, `managed-services.md` and `shared-hosting.md`, with `index.md` as the overview.
  - `hosting.md` is a reference page.
- **First deploy walkthrough**
  - `first-deploy.md` is the main task.
  - Companion pages cover `first-deploy-staging.md`, `first-deploy-proxy-and-storage.md`, `first-deploy-monitoring.md` and `first-deploy-after-launch.md`.
  - `two-client-stacks.md` is a related task.
- **Deploy lifecycle and hardening**
  - `deploy-and-rollback.md` covers deploying and rolling back.
  - `deployment-hardening.md` is a reference page.
  - `configuration.md` explains configuration as a concept.
  - `key-rotation.md` and `dependency-drill.md` are maintenance tasks.
- **Backups**
  - `backups.md` is the overview.
  - `backup-server.md`, `backups-restoring.md` and `backups-restore-drill.md` are the task guides.
  - Tool concept pages: `restic.md`, `rclone.md`, `mongodb-database-tools.md` and `garage.md`.
- **Monitoring and observability**
  - `health-checks.md` covers health checks.
  - `gatus.md`, `prometheus.md`, `loki.md`, `opentelemetry.md` and `winston.md` describe the monitoring and logging tools.
  - `add-monitoring-from-core.md` is the task for adding monitoring.

## How it connects

The module's listed dependencies are the repository root, `docker/` and `docs/reference/`. The pages here sit alongside those and describe the operational side of the project. Those links are in the dependency graph. The page lists don't show what each one references, so check the individual pages for specifics. The `docker-server.md` deployment option and the stack-oriented pages (such as `two-client-stacks.md`) are the likeliest to touch `docker/` and root-level configuration. `docs/reference/` is the natural place for deeper lookup material, while the `reference`-type pages here (`hosting.md`, `deployment-hardening.md`) stay operations-focused.

## Where to start

- `start.md` gives the orientation to the section.
- `ways-to-deploy/index.md` helps you pick a deployment approach. After that, follow `first-deploy.md` for the walkthrough.

## Connected modules
```mermaid
flowchart LR
    m_docs_operate["docs/operate/"]
    m_docker["docker/<br/>33 files"]
    m_docs_reference["docs/reference/<br/>20 files"]
    m_docs_operate --- m_docker
    m_docs_operate --- m_docs_reference
    style m_docs_operate stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docker|docker/]] · [[target-repo_docs_reference|docs/reference/]]

## Files
- `docs/operate/add-monitoring-from-core.md` — type: task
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
- `docs/operate/garage.md` — type: concept
- `docs/operate/gatus.md` — type: concept
- `docs/operate/health-checks.md` — type: concept
- `docs/operate/hosting.md` — type: reference
- `docs/operate/key-rotation.md` — type: task
- `docs/operate/loki.md` — type: concept
- `docs/operate/mongodb-database-tools.md` — type: concept
- `docs/operate/opentelemetry.md` — type: concept
- `docs/operate/prometheus.md` — type: concept
- `docs/operate/rclone.md` — type: concept
- `docs/operate/restic.md` — type: concept
- `docs/operate/start.md` — type: concept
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
