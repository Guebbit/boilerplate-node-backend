---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/operate/
files: 34
updated: 2026-12-19T04:52:18.280072+00:00
---

# docs/operate/

## Purpose

`docs/operate/` is the operator's handbook for running this app in production. It covers choosing a host, deploying for the first time, shipping and rolling back updates, configuring the environment, backing up and restoring, and monitoring a running stack. It is provider-neutral: it names what a host must offer and never recommends a vendor.

## Key parts

- **Entry points**: `start.md` is the hub, with a "you want to… / read" table. `hosting.md` and `ways-to-deploy/` (`docker-server`, `container-paas`, `kubernetes`, `managed-services`, `shared-hosting`) say which kinds of host can run the app. The shipped Docker/Podman Compose path is the supported one. PaaS and managed services are "with changes", Kubernetes is not supported, and shared hosting can't run it.
- **First deploy**: `first-deploy.md` is the main walkthrough, with `first-deploy-staging`, `-proxy-and-storage`, `-monitoring` and `-after-launch` as follow-on steps. It uses `compose.yaml` plus `compose.production.yaml`, which runs the built image, binds the API port to loopback, and puts optional features behind profiles such as `bundled`, `backup`, `restore-drill`, `monitoring` and `logs`.
- **Day-2 operations**: `deploy-and-rollback.md`, `key-rotation.md`, `two-client-stacks.md` (two clients on one host), `dependency-drill.md` (what a down dependency does), and `add-monitoring-from-core.md`.
- **Configuration and health**: `configuration.md` explains that env vars are read in one layer, validated once at boot, and exposed as a typed, frozen object. `health-checks.md` sets the rule of one container, one job, one check.
- **Backups**: `backups.md` describes the opt-in `backup` service, which dumps the database and copies uploaded files into an encrypted restic repository. `backup-server.md`, `backups-restoring.md` and `backups-restore-drill.md` cover the destination, restores, and the restore drill.
- **Tool concept pages**: `restic`, `rclone`, `garage`, `mongodb-database-tools` (backup and storage); `gatus`, `prometheus`, `loki`, `opentelemetry`, `winston` (monitoring, logs and telemetry).
- **Hardening**: `deployment-hardening.md` has recipes for controls the code can't implement itself, such as TLS termination, email authentication (SPF/DKIM/DMARC), and supply-chain provenance (SBOM and signing).

## How it connects

- **`docker/`**: The pages describe the scripts and configs kept there. Examples are the backup image and scripts, the deploy and drill scripts (`deploy.sh`, `dependency-drill.sh`, `deploy-drill.sh`), `garage.toml`, and the proxy and observability config.
- **Repository root**: The docs refer to `compose.yaml`, `compose.production.yaml`, `compose.override.yaml` and `.env-example`, which define the stack being operated.
- **`docs/understand/defences/`**: `deployment-hardening.md` is the destination for rows in "Web Attacks & Defences" that say "Not this layer" or "the deployment's".
- **`docs/understand/` and `docs/reference/`**: Operate pages link into these for background and lookup material, while staying focused on tasks.

## Where to start

- `start.md`: it maps every task to its page and groups all the pages.
- `first-deploy.md`: it explains the production deployment shape and the compose profiles that the other pages build on.

## Connected modules
```mermaid
flowchart LR
    m_docs_operate["docs/operate/"]
    m_docker["docker/<br/>33 files"]
    m_docs_reference["docs/reference/<br/>20 files"]
    m_docs_understand["docs/understand/<br/>58 files"]
    m_docs_understand_defences["docs/understand/defences/<br/>20 files"]
    m_docs_operate --- m_docker
    m_docs_operate --- m_docs_reference
    m_docs_operate --- m_docs_understand
    m_docs_operate --- m_docs_understand_defences
    style m_docs_operate stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docker|docker/]] · [[target-repo_docs_reference|docs/reference/]] · [[target-repo_docs_understand|docs/understand/]] · [[target-repo_docs_understand_defences|docs/understand/defences/]]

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
