---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: docs/operate/
files: 34
updated: 2026-12-24T23:46:05.752482+00:00
---

# docs/operate/

## Purpose

`docs/operate/` is the operator's handbook. It covers how to deploy the application, run it in production, monitor it, back it up and restore it. Most pages are step-by-step tasks, such as first deploy, deploy and rollback, backup and restore drills, and key rotation. The rest are concept or reference pages that explain the tools and options those tasks rely on.

## Key parts

- **Orientation and deployment options**
  - `start.md` is the concept page that opens the section.
  - `hosting.md` is a reference page on hosting.
  - `ways-to-deploy/` compares deployment targets, with an `index.md` and one page each for Docker server, Kubernetes, container PaaS, managed services and shared hosting.
- **First deploy walkthrough**
  - `first-deploy.md` is the main page.
  - It is split into `first-deploy-staging.md`, `first-deploy-proxy-and-storage.md`, `first-deploy-monitoring.md` and `first-deploy-after-launch.md`.
  - `two-client-stacks.md` is a related task page.
- **Day-to-day operations**
  - `deploy-and-rollback.md` covers releasing and rolling back.
  - `key-rotation.md` covers rotating keys.
  - `dependency-drill.md` is a drill task.
  - `configuration.md` explains configuration.
  - `deployment-hardening.md` is a hardening reference.
- **Backups**
  - Task pages: `backups.md`, `backup-server.md`, `backups-restoring.md` and `backups-restore-drill.md`.
  - Tool concept pages: `restic.md`, `rclone.md`, `garage.md` and `mongodb-database-tools.md`.
- **Monitoring and observability**
  - `health-checks.md` covers health checks.
  - `gatus.md`, `prometheus.md`, `loki.md`, `opentelemetry.md` and `winston.md` each describe one tool.
  - `add-monitoring-from-core.md` is a task page on adding monitoring.

## How it connects

The dependency graph links this module to the repository root, `docs/`, `docs/reference/`, `docs/understand/`, `docs/understand/defences/` and `k8s/`. I couldn't read the files, so I only know the file list and each file's declared type. I haven't verified how the pages link to those modules or what they say about them. From the names alone:

- `k8s/` likely relates to `ways-to-deploy/kubernetes.md`.
- `docs/understand/defences/` likely relates to `deployment-hardening.md`.
- `docs/reference/` and `docs/understand/` likely sit alongside the task and concept pages here.

## Where to start

- `start.md` introduces the operations section.
- `ways-to-deploy/index.md` helps you pick a deployment target before you follow `first-deploy.md`.

## Connected modules
```mermaid
flowchart LR
    m_docs_operate["docs/operate/"]
    m_docs["docs/<br/>11 files"]
    m_docs_reference["docs/reference/<br/>20 files"]
    m_docs_understand["docs/understand/<br/>58 files"]
    m_docs_understand_defences["docs/understand/defences/<br/>20 files"]
    m_k8s["k8s/<br/>24 files"]
    m_docs_operate --- m_docs
    m_docs_operate --- m_docs_reference
    m_docs_operate --- m_docs_understand
    m_docs_operate --- m_docs_understand_defences
    m_docs_operate --- m_k8s
    style m_docs_operate stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_docs|docs/]] · [[boilerplate-node-backend_docs_reference|docs/reference/]] · [[boilerplate-node-backend_docs_understand|docs/understand/]] · [[boilerplate-node-backend_docs_understand_defences|docs/understand/defences/]] · [[boilerplate-node-backend_k8s|k8s/]]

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
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
