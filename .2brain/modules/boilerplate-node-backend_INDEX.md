---
tags:
  - 2brain
  - 2brain/index
  - project/boilerplate-node-backend
type: index
modules: 30
updated: 2026-12-29T05:34:40.621348+00:00
---

# boilerplate-node-backend

`boilerplate-node-backend` appears to be a Node.js backend starter template. Its `src/` tree is layered: `kernel/` and `app/` sit at the core, `modules/` holds feature modules (`notes`, `site`, `admin-key`, with `notes` split into controllers and services), and `infrastructure/` supplies the technical concerns (HTTP, persistence, config, security, observability, i18n, runtime, adapters, surfaces). Around that, `shared/` holds common code, and a large `scripts/` area contains tooling for audits, CI, contracts, docs, ESLint rules, mutation testing, pairing, scaffolding, and testing.

## Module map
```mermaid
flowchart LR
    m_scripts["scripts/<br/>22 files"]
    m_scripts_audit["scripts/audit/<br/>27 files"]
    m_scripts_ci["scripts/ci/<br/>7 files"]
    m_scripts_contracts["scripts/contracts/<br/>47 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_scripts_eslint["scripts/eslint/<br/>7 files"]
    m_scripts_mutation["scripts/mutation/<br/>14 files"]
    m_scripts_pairing["scripts/pairing/<br/>6 files"]
    m_scripts_scaffold["scripts/scaffold/<br/>10 files"]
    m_scripts_testing["scripts/testing/<br/>10 files"]
    m_shared["shared/<br/>35 files"]
    m_src["src/<br/>10 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_i18n["src/infrastructure/i18n/<br/>8 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_infrastructure_security["src/infrastructure/security/<br/>7 files"]
    m_src_infrastructure_surfaces["src/infrastructure/surfaces/<br/>6 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_admin_key["src/modules/admin-key/<br/>6 files"]
    m_src_modules_notes["src/modules/notes/<br/>29 files"]
    m_src_modules_notes_controllers["src/modules/notes/controllers/<br/>7 files"]
    m_src_modules_notes_services["src/modules/notes/services/<br/>7 files"]
    m_src_modules_site["src/modules/site/<br/>9 files"]
    m_src_types["src/types/<br/>5 files"]
    m_root["/ (repository root)<br/>83 files"]
    m_scripts --- m_scripts_contracts
    m_scripts --- m_scripts_docs
    m_scripts --- m_src
    m_scripts --- m_src_app
    m_scripts --- m_src_infrastructure_adapters
    m_scripts --- m_src_infrastructure_config
    m_scripts --- m_src_infrastructure_observability
    m_scripts --- m_src_infrastructure_persistence
    m_scripts --- m_src_infrastructure_runtime
    m_scripts --- m_src_kernel
    m_scripts_contracts --- m_src_infrastructure_adapters
    m_scripts_contracts --- m_src_infrastructure_config
    m_scripts_contracts --- m_src_kernel
    m_scripts_docs --- m_src
    m_scripts_docs --- m_src_app
    m_scripts_docs --- m_src_infrastructure_adapters
    m_scripts_docs --- m_src_infrastructure_config
    m_scripts_docs --- m_src_infrastructure_http
    m_scripts_docs --- m_src_infrastructure_observability
    m_scripts_docs --- m_src_kernel
    m_scripts_docs --- m_src_types
    m_src --- m_src_app
    m_src --- m_src_infrastructure_adapters
    m_src --- m_src_infrastructure_config
    m_src --- m_src_infrastructure_http
    m_src --- m_src_infrastructure_i18n
    m_src --- m_src_infrastructure_persistence
    m_src --- m_src_infrastructure_runtime
    m_src --- m_src_kernel
    m_src --- m_src_types
    m_src_app --- m_src_infrastructure_adapters
    m_src_app --- m_src_infrastructure_config
    m_src_app --- m_src_infrastructure_http
    m_src_app --- m_src_infrastructure_observability
    m_src_app --- m_src_infrastructure_persistence
    m_src_app --- m_src_kernel
    m_src_app --- m_src_types
    m_src_infrastructure_adapters --- m_src_infrastructure_config
    m_src_infrastructure_adapters --- m_src_infrastructure_http
    m_src_infrastructure_adapters --- m_src_infrastructure_i18n
    m_src_infrastructure_adapters --- m_src_infrastructure_observability
    m_src_infrastructure_adapters --- m_src_infrastructure_persistence
    m_src_infrastructure_adapters --- m_src_infrastructure_runtime
    m_src_infrastructure_adapters --- m_src_kernel
    m_src_infrastructure_adapters --- m_src_modules_notes
    m_src_infrastructure_adapters --- m_src_modules_notes_services
    m_src_infrastructure_adapters --- m_src_types
    m_src_infrastructure_config --- m_src_infrastructure_http
    m_src_infrastructure_config --- m_src_infrastructure_i18n
    m_src_infrastructure_config --- m_src_infrastructure_observability
    m_src_infrastructure_config --- m_src_infrastructure_persistence
    m_src_infrastructure_config --- m_src_infrastructure_runtime
    m_src_infrastructure_config --- m_src_kernel
    m_src_infrastructure_config --- m_src_modules_notes
    m_src_infrastructure_http --- m_src_infrastructure_i18n
    m_src_infrastructure_http --- m_src_infrastructure_observability
    m_src_infrastructure_http --- m_src_infrastructure_persistence
    m_src_infrastructure_http --- m_src_infrastructure_runtime
    m_src_infrastructure_http --- m_src_kernel
    m_src_infrastructure_http --- m_src_modules_notes
    m_src_infrastructure_http --- m_src_modules_notes_services
    m_src_infrastructure_http --- m_src_types
    m_src_infrastructure_i18n --- m_src_kernel
    m_src_infrastructure_observability --- m_src_kernel
    m_src_infrastructure_observability --- m_src_types
    m_src_infrastructure_persistence --- m_src_kernel
    m_src_infrastructure_runtime --- m_src_kernel
    m_src_kernel --- m_src_modules_notes
    m_src_kernel --- m_src_modules_notes_services
    m_src_kernel --- m_src_types
```

_63 lower-traffic connection(s) hidden to keep the diagram readable._

## Modules
- [[boilerplate-node-backend_scripts|scripts/]] — 22 files, 18 connected modules
- [[boilerplate-node-backend_scripts_audit|scripts/audit/]] — 27 files, 4 connected modules
- [[boilerplate-node-backend_scripts_ci|scripts/ci/]] — 7 files, 1 connected module
- [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] — 47 files, 9 connected modules
- [[boilerplate-node-backend_scripts_docs|scripts/docs/]] — 20 files, 15 connected modules
- [[boilerplate-node-backend_scripts_eslint|scripts/eslint/]] — 7 files, 3 connected modules
- [[boilerplate-node-backend_scripts_mutation|scripts/mutation/]] — 14 files, 5 connected modules
- [[boilerplate-node-backend_scripts_pairing|scripts/pairing/]] — 6 files, 2 connected modules
- [[boilerplate-node-backend_scripts_scaffold|scripts/scaffold/]] — 10 files, 4 connected modules
- [[boilerplate-node-backend_scripts_testing|scripts/testing/]] — 10 files, 4 connected modules
- [[boilerplate-node-backend_shared|shared/]] — 35 files, 4 connected modules
- [[boilerplate-node-backend_src|src/]] — 10 files, 15 connected modules
- [[boilerplate-node-backend_src_app|src/app/]] — 17 files, 14 connected modules
- [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] — 36 files, 19 connected modules
- [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] — 20 files, 18 connected modules
- [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] — 33 files, 18 connected modules
- [[boilerplate-node-backend_src_infrastructure_i18n|src/infrastructure/i18n/]] — 8 files, 11 connected modules
- [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] — 20 files, 13 connected modules
- [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] — 20 files, 13 connected modules
- [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] — 12 files, 12 connected modules
- [[boilerplate-node-backend_src_infrastructure_security|src/infrastructure/security/]] — 7 files, 7 connected modules
- [[boilerplate-node-backend_src_infrastructure_surfaces|src/infrastructure/surfaces/]] — 6 files, 5 connected modules
- [[boilerplate-node-backend_src_kernel|src/kernel/]] — 15 files, 19 connected modules
- [[boilerplate-node-backend_src_modules_admin-key|src/modules/admin-key/]] — 6 files, 7 connected modules
- [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]] — 29 files, 11 connected modules
- [[boilerplate-node-backend_src_modules_notes_controllers|src/modules/notes/controllers/]] — 7 files, 6 connected modules
- [[boilerplate-node-backend_src_modules_notes_services|src/modules/notes/services/]] — 7 files, 11 connected modules
- [[boilerplate-node-backend_src_modules_site|src/modules/site/]] — 9 files, 5 connected modules
- [[boilerplate-node-backend_src_types|src/types/]] — 5 files, 14 connected modules
- [[boilerplate-node-backend_ROOT|/ (repository root)]] — 83 files, 21 connected modules
