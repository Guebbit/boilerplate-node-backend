---
tags:
  - 2brain
  - 2brain/index
  - project/boilerplate-node-backend
type: index
modules: 30
updated: 2026-12-24T23:49:47.968885+00:00
---

# boilerplate-node-backend

`boilerplate-node-backend` is a Node.js backend starter built around a layered, modular design. The application code in `src/` is split into `app`, `kernel`, `infrastructure` (adapters, config, http, observability, persistence, runtime) and feature modules (`notes` and `site`). Around it sit supporting material: `docs/` (organized into understand, operate and reference, with a section on defences), `scripts/` for auditing, contracts, docs, mutation testing and scaffolding, `shared/` for cases, contracts and rules, and `scenarios/`. Deployment is covered by `docker/` and `k8s/`.

## Module map
```mermaid
flowchart LR
    m_docker["docker/<br/>33 files"]
    m_docs["docs/<br/>11 files"]
    m_docs_operate["docs/operate/<br/>34 files"]
    m_docs_reference["docs/reference/<br/>20 files"]
    m_docs_understand["docs/understand/<br/>58 files"]
    m_docs_understand_defences["docs/understand/defences/<br/>20 files"]
    m_k8s["k8s/<br/>24 files"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>50 files"]
    m_scripts_audit["scripts/audit/<br/>27 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_scripts_mutation["scripts/mutation/<br/>14 files"]
    m_scripts_scaffold["scripts/scaffold/<br/>10 files"]
    m_shared_cases["shared/cases/<br/>12 files"]
    m_shared_contracts["shared/contracts/<br/>10 files"]
    m_shared_rules["shared/rules/<br/>27 files"]
    m_src["src/<br/>21 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure["src/infrastructure/<br/>22 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>19 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>53 files"]
    m_src_modules_site["src/modules/site/<br/>10 files"]
    m_root["/ (repository root)<br/>488 files"]
    m_docs_understand --- m_src
    m_scenarios --- m_scripts
    m_scenarios --- m_scripts_docs
    m_scenarios --- m_src
    m_scenarios --- m_src_infrastructure
    m_scenarios --- m_src_infrastructure_adapters
    m_scenarios --- m_src_infrastructure_config
    m_scenarios --- m_src_infrastructure_runtime
    m_scenarios --- m_src_kernel
    m_scripts --- m_scripts_contracts
    m_scripts --- m_scripts_docs
    m_scripts --- m_src
    m_scripts --- m_src_app
    m_scripts --- m_src_infrastructure
    m_scripts --- m_src_infrastructure_adapters
    m_scripts --- m_src_infrastructure_config
    m_scripts --- m_src_infrastructure_persistence
    m_scripts --- m_src_infrastructure_runtime
    m_scripts --- m_src_kernel
    m_scripts_contracts --- m_src
    m_scripts_contracts --- m_src_infrastructure_adapters
    m_scripts_contracts --- m_src_infrastructure_config
    m_scripts_contracts --- m_src_kernel
    m_scripts_docs --- m_src
    m_scripts_docs --- m_src_app
    m_scripts_docs --- m_src_infrastructure
    m_scripts_docs --- m_src_infrastructure_adapters
    m_scripts_docs --- m_src_infrastructure_config
    m_scripts_docs --- m_src_infrastructure_http
    m_scripts_docs --- m_src_kernel
    m_src --- m_src_app
    m_src --- m_src_infrastructure
    m_src --- m_src_infrastructure_adapters
    m_src --- m_src_infrastructure_config
    m_src --- m_src_infrastructure_http
    m_src --- m_src_infrastructure_observability
    m_src --- m_src_infrastructure_persistence
    m_src --- m_src_infrastructure_runtime
    m_src --- m_src_kernel
    m_src --- m_src_modules_notes
    m_src_app --- m_src_infrastructure
    m_src_app --- m_src_infrastructure_adapters
    m_src_app --- m_src_infrastructure_config
    m_src_app --- m_src_infrastructure_runtime
    m_src_app --- m_src_kernel
    m_src_infrastructure --- m_src_infrastructure_adapters
    m_src_infrastructure --- m_src_infrastructure_config
    m_src_infrastructure --- m_src_infrastructure_http
    m_src_infrastructure --- m_src_infrastructure_runtime
    m_src_infrastructure --- m_src_kernel
    m_src_infrastructure --- m_src_modules_notes
    m_src_infrastructure_adapters --- m_src_infrastructure_config
    m_src_infrastructure_adapters --- m_src_infrastructure_http
    m_src_infrastructure_adapters --- m_src_infrastructure_observability
    m_src_infrastructure_adapters --- m_src_infrastructure_persistence
    m_src_infrastructure_adapters --- m_src_infrastructure_runtime
    m_src_infrastructure_adapters --- m_src_kernel
    m_src_infrastructure_adapters --- m_src_modules_notes
    m_src_infrastructure_config --- m_src_infrastructure_http
    m_src_infrastructure_config --- m_src_infrastructure_observability
    m_src_infrastructure_config --- m_src_infrastructure_persistence
    m_src_infrastructure_config --- m_src_infrastructure_runtime
    m_src_infrastructure_config --- m_src_kernel
    m_src_infrastructure_config --- m_src_modules_notes
    m_src_infrastructure_http --- m_src_infrastructure_runtime
    m_src_infrastructure_http --- m_src_kernel
    m_src_infrastructure_observability --- m_src_kernel
    m_src_infrastructure_persistence --- m_src_kernel
    m_src_infrastructure_runtime --- m_src_kernel
    m_src_kernel --- m_src_modules_notes
```

_58 lower-traffic connection(s) hidden to keep the diagram readable._

## Modules
- [[boilerplate-node-backend_docker|docker/]] — 33 files, 1 connected module
- [[boilerplate-node-backend_docs|docs/]] — 11 files, 5 connected modules
- [[boilerplate-node-backend_docs_operate|docs/operate/]] — 34 files, 6 connected modules
- [[boilerplate-node-backend_docs_reference|docs/reference/]] — 20 files, 2 connected modules
- [[boilerplate-node-backend_docs_understand|docs/understand/]] — 58 files, 8 connected modules
- [[boilerplate-node-backend_docs_understand_defences|docs/understand/defences/]] — 20 files, 5 connected modules
- [[boilerplate-node-backend_k8s|k8s/]] — 24 files, 7 connected modules
- [[boilerplate-node-backend_scenarios|scenarios/]] — 29 files, 13 connected modules
- [[boilerplate-node-backend_scripts|scripts/]] — 50 files, 16 connected modules
- [[boilerplate-node-backend_scripts_audit|scripts/audit/]] — 27 files, 7 connected modules
- [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] — 45 files, 12 connected modules
- [[boilerplate-node-backend_scripts_docs|scripts/docs/]] — 19 files, 14 connected modules
- [[boilerplate-node-backend_scripts_mutation|scripts/mutation/]] — 14 files, 3 connected modules
- [[boilerplate-node-backend_scripts_scaffold|scripts/scaffold/]] — 10 files, 5 connected modules
- [[boilerplate-node-backend_shared_cases|shared/cases/]] — 12 files, 4 connected modules
- [[boilerplate-node-backend_shared_contracts|shared/contracts/]] — 10 files, 7 connected modules
- [[boilerplate-node-backend_shared_rules|shared/rules/]] — 27 files, 4 connected modules
- [[boilerplate-node-backend_src|src/]] — 21 files, 19 connected modules
- [[boilerplate-node-backend_src_app|src/app/]] — 16 files, 13 connected modules
- [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] — 22 files, 14 connected modules
- [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] — 36 files, 19 connected modules
- [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] — 20 files, 16 connected modules
- [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] — 33 files, 13 connected modules
- [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] — 20 files, 11 connected modules
- [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] — 19 files, 11 connected modules
- [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] — 12 files, 14 connected modules
- [[boilerplate-node-backend_src_kernel|src/kernel/]] — 15 files, 16 connected modules
- [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]] — 53 files, 13 connected modules
- [[boilerplate-node-backend_src_modules_site|src/modules/site/]] — 10 files, 6 connected modules
- [[boilerplate-node-backend_ROOT|/ (repository root)]] — 488 files, 28 connected modules
