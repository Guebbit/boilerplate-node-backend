---
tags:
  - 2brain
  - 2brain/index
  - project/target-repo
type: index
modules: 30
updated: 2026-12-14T09:41:03.930764+00:00
---

# target-repo

This repository appears to be a layered backend service with a notes module and a site module. The source in `src/` is split into an application layer (`app/`), a `kernel/`, and an `infrastructure/` tree covering adapters, config, HTTP, observability, persistence and runtime, with the feature code under `src/modules/`. Around it sit deployment assets (`docker/`, `k8s/`), shared contracts, rules and cases (`shared/`), and `scenarios/`. A large `scripts/` tree holds tooling for auditing, contracts, docs, mutation testing, scaffolding and testing. Documentation in `docs/` is grouped into operating the system, understanding its design (including a section on defences), and reference material.

## Module map
```mermaid
flowchart LR
    m_docker["docker/<br/>33 files"]
    m_docs_operate["docs/operate/<br/>34 files"]
    m_docs_reference["docs/reference/<br/>20 files"]
    m_docs_understand["docs/understand/<br/>58 files"]
    m_docs_understand_defences["docs/understand/defences/<br/>20 files"]
    m_k8s["k8s/<br/>23 files"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>35 files"]
    m_scripts_audit["scripts/audit/<br/>30 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_scripts_mutation["scripts/mutation/<br/>14 files"]
    m_scripts_scaffold["scripts/scaffold/<br/>10 files"]
    m_scripts_testing["scripts/testing/<br/>9 files"]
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
    m_src_modules_notes["src/modules/notes/<br/>52 files"]
    m_src_modules_site["src/modules/site/<br/>10 files"]
    m_root["/ (repository root)<br/>489 files"]
    m_scenarios --- m_scripts
    m_scenarios --- m_scripts_docs
    m_scenarios --- m_src
    m_scenarios --- m_src_app
    m_scenarios --- m_src_infrastructure
    m_scenarios --- m_src_infrastructure_adapters
    m_scenarios --- m_src_infrastructure_config
    m_scenarios --- m_src_infrastructure_http
    m_scenarios --- m_src_infrastructure_runtime
    m_scenarios --- m_src_kernel
    m_scenarios --- m_src_modules_notes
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
    m_scripts_audit --- m_src_infrastructure_adapters
    m_scripts_contracts --- m_src
    m_scripts_contracts --- m_src_infrastructure_adapters
    m_scripts_contracts --- m_src_infrastructure_config
    m_scripts_contracts --- m_src_kernel
    m_scripts_contracts --- m_src_modules_notes
    m_scripts_docs --- m_src
    m_scripts_docs --- m_src_app
    m_scripts_docs --- m_src_infrastructure
    m_scripts_docs --- m_src_infrastructure_adapters
    m_scripts_docs --- m_src_infrastructure_config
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
    m_src_app --- m_src_infrastructure_adapters
    m_src_app --- m_src_infrastructure_config
    m_src_app --- m_src_kernel
    m_src_infrastructure --- m_src_infrastructure_adapters
    m_src_infrastructure --- m_src_infrastructure_config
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
    m_src_infrastructure_http --- m_src_kernel
    m_src_infrastructure_http --- m_src_modules_notes
    m_src_infrastructure_observability --- m_src_kernel
    m_src_infrastructure_persistence --- m_src_kernel
    m_src_infrastructure_runtime --- m_src_kernel
    m_src_infrastructure_runtime --- m_src_modules_notes
    m_src_kernel --- m_src_modules_notes
```

_49 lower-traffic connection(s) hidden to keep the diagram readable._

## Modules
- [[target-repo_docker|docker/]] — 33 files, 2 connected modules
- [[target-repo_docs_operate|docs/operate/]] — 34 files, 3 connected modules
- [[target-repo_docs_reference|docs/reference/]] — 20 files, 2 connected modules
- [[target-repo_docs_understand|docs/understand/]] — 58 files, 3 connected modules
- [[target-repo_docs_understand_defences|docs/understand/defences/]] — 20 files, 2 connected modules
- [[target-repo_k8s|k8s/]] — 23 files, 3 connected modules
- [[target-repo_scenarios|scenarios/]] — 29 files, 13 connected modules
- [[target-repo_scripts|scripts/]] — 35 files, 16 connected modules
- [[target-repo_scripts_audit|scripts/audit/]] — 30 files, 7 connected modules
- [[target-repo_scripts_contracts|scripts/contracts/]] — 45 files, 12 connected modules
- [[target-repo_scripts_docs|scripts/docs/]] — 19 files, 13 connected modules
- [[target-repo_scripts_mutation|scripts/mutation/]] — 14 files, 4 connected modules
- [[target-repo_scripts_scaffold|scripts/scaffold/]] — 10 files, 5 connected modules
- [[target-repo_scripts_testing|scripts/testing/]] — 9 files, 3 connected modules
- [[target-repo_shared_cases|shared/cases/]] — 12 files, 3 connected modules
- [[target-repo_shared_contracts|shared/contracts/]] — 10 files, 6 connected modules
- [[target-repo_shared_rules|shared/rules/]] — 27 files, 4 connected modules
- [[target-repo_src|src/]] — 21 files, 17 connected modules
- [[target-repo_src_app|src/app/]] — 16 files, 13 connected modules
- [[target-repo_src_infrastructure|src/infrastructure/]] — 22 files, 13 connected modules
- [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] — 36 files, 19 connected modules
- [[target-repo_src_infrastructure_config|src/infrastructure/config/]] — 20 files, 16 connected modules
- [[target-repo_src_infrastructure_http|src/infrastructure/http/]] — 33 files, 13 connected modules
- [[target-repo_src_infrastructure_observability|src/infrastructure/observability/]] — 20 files, 11 connected modules
- [[target-repo_src_infrastructure_persistence|src/infrastructure/persistence/]] — 19 files, 11 connected modules
- [[target-repo_src_infrastructure_runtime|src/infrastructure/runtime/]] — 12 files, 13 connected modules
- [[target-repo_src_kernel|src/kernel/]] — 15 files, 16 connected modules
- [[target-repo_src_modules_notes|src/modules/notes/]] — 52 files, 14 connected modules
- [[target-repo_src_modules_site|src/modules/site/]] — 10 files, 7 connected modules
- [[target-repo_ROOT|/ (repository root)]] — 489 files, 26 connected modules
