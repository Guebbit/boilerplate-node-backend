---
tags:
  - 2brain
  - 2brain/index
  - project/target-repo
type: index
modules: 30
updated: 2026-12-14T14:25:57.904454+00:00
---

# target-repo

`target-repo` appears to be a backend service, organized around a `src/` tree that splits shared infrastructure (`src/infrastructure/`, including adapters and HTTP) from feature modules under `src/modules/`. These cover accounts, users, access, API keys, audit logs, notes, webhooks, locales, and observability. Alongside the code are operational and supporting directories for Kubernetes manifests (`k8s/`), an observability stack under `docker/`, test `scenarios/`, and `scripts/` for audit and contract checks, plus `shared/` rules. A substantial `docs/` tree is organized into understanding (including defences), operating, module, and reference material.

## Module map
```mermaid
flowchart LR
    m_docker_observability["docker/observability/<br/>24 files"]
    m_docs_modules["docs/modules/<br/>22 files"]
    m_docs_operate["docs/operate/<br/>38 files"]
    m_docs_reference["docs/reference/<br/>21 files"]
    m_docs_understand["docs/understand/<br/>65 files"]
    m_docs_understand_defences["docs/understand/defences/<br/>21 files"]
    m_k8s["k8s/<br/>23 files"]
    m_scenarios["scenarios/<br/>36 files"]
    m_scripts["scripts/<br/>88 files"]
    m_scripts_audit["scripts/audit/<br/>29 files"]
    m_scripts_contracts["scripts/contracts/<br/>47 files"]
    m_shared["shared/<br/>26 files"]
    m_shared_rules["shared/rules/<br/>27 files"]
    m_src["src/<br/>64 files"]
    m_src_infrastructure["src/infrastructure/<br/>94 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_modules_access["src/modules/access/<br/>21 files"]
    m_src_modules_account["src/modules/account/<br/>182 files"]
    m_src_modules_account_controllers["src/modules/account/controllers/<br/>44 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>36 files"]
    m_src_modules_api_keys["src/modules/api-keys/<br/>34 files"]
    m_src_modules_audit_logs["src/modules/audit-logs/<br/>23 files"]
    m_src_modules_locales["src/modules/locales/<br/>55 files"]
    m_src_modules_notes["src/modules/notes/<br/>53 files"]
    m_src_modules_observability["src/modules/observability/<br/>44 files"]
    m_src_modules_users["src/modules/users/<br/>72 files"]
    m_src_modules_users_services["src/modules/users/services/<br/>21 files"]
    m_src_modules_webhooks["src/modules/webhooks/<br/>72 files"]
    m_root["/ (repository root)<br/>564 files"]
    m_scenarios --- m_src
    m_scenarios --- m_src_infrastructure
    m_scenarios --- m_src_infrastructure_adapters
    m_scenarios --- m_src_infrastructure_http
    m_scenarios --- m_src_modules_account
    m_scenarios --- m_src_modules_users
    m_scripts --- m_src
    m_scripts --- m_src_infrastructure
    m_scripts --- m_src_infrastructure_adapters
    m_scripts --- m_src_infrastructure_http
    m_scripts --- m_src_modules_access
    m_scripts --- m_src_modules_account
    m_scripts_audit --- m_src_infrastructure_adapters
    m_scripts_contracts --- m_src
    m_scripts_contracts --- m_src_infrastructure_adapters
    m_shared --- m_src
    m_shared --- m_src_modules_account
    m_src --- m_src_infrastructure
    m_src --- m_src_infrastructure_adapters
    m_src --- m_src_infrastructure_http
    m_src --- m_src_modules_access
    m_src --- m_src_modules_account
    m_src --- m_src_modules_account_controllers
    m_src --- m_src_modules_account_services
    m_src --- m_src_modules_api_keys
    m_src --- m_src_modules_audit_logs
    m_src --- m_src_modules_locales
    m_src --- m_src_modules_notes
    m_src --- m_src_modules_observability
    m_src --- m_src_modules_users
    m_src --- m_src_modules_users_services
    m_src --- m_src_modules_webhooks
    m_src_infrastructure --- m_src_infrastructure_adapters
    m_src_infrastructure --- m_src_infrastructure_http
    m_src_infrastructure --- m_src_modules_access
    m_src_infrastructure --- m_src_modules_account
    m_src_infrastructure --- m_src_modules_account_services
    m_src_infrastructure --- m_src_modules_api_keys
    m_src_infrastructure --- m_src_modules_audit_logs
    m_src_infrastructure --- m_src_modules_notes
    m_src_infrastructure --- m_src_modules_observability
    m_src_infrastructure --- m_src_modules_users
    m_src_infrastructure --- m_src_modules_users_services
    m_src_infrastructure --- m_src_modules_webhooks
    m_src_infrastructure_adapters --- m_src_infrastructure_http
    m_src_infrastructure_adapters --- m_src_modules_access
    m_src_infrastructure_adapters --- m_src_modules_account
    m_src_infrastructure_adapters --- m_src_modules_account_controllers
    m_src_infrastructure_adapters --- m_src_modules_account_services
    m_src_infrastructure_adapters --- m_src_modules_api_keys
    m_src_infrastructure_adapters --- m_src_modules_audit_logs
    m_src_infrastructure_adapters --- m_src_modules_locales
    m_src_infrastructure_adapters --- m_src_modules_notes
    m_src_infrastructure_adapters --- m_src_modules_observability
    m_src_infrastructure_adapters --- m_src_modules_users
    m_src_infrastructure_adapters --- m_src_modules_users_services
    m_src_infrastructure_adapters --- m_src_modules_webhooks
    m_src_infrastructure_http --- m_src_modules_access
    m_src_infrastructure_http --- m_src_modules_account
    m_src_infrastructure_http --- m_src_modules_account_services
    m_src_infrastructure_http --- m_src_modules_api_keys
    m_src_infrastructure_http --- m_src_modules_audit_logs
    m_src_infrastructure_http --- m_src_modules_notes
    m_src_infrastructure_http --- m_src_modules_observability
    m_src_infrastructure_http --- m_src_modules_users
    m_src_infrastructure_http --- m_src_modules_webhooks
    m_src_modules_access --- m_src_modules_account
    m_src_modules_access --- m_src_modules_users
    m_src_modules_account --- m_src_modules_users
    m_src_modules_account --- m_src_modules_webhooks
```

_70 lower-traffic connection(s) hidden to keep the diagram readable._

## Modules
- [[target-repo_docker_observability|docker/observability/]] — 24 files, 1 connected module
- [[target-repo_docs_modules|docs/modules/]] — 22 files, 4 connected modules
- [[target-repo_docs_operate|docs/operate/]] — 38 files, 3 connected modules
- [[target-repo_docs_reference|docs/reference/]] — 21 files, 3 connected modules
- [[target-repo_docs_understand|docs/understand/]] — 65 files, 5 connected modules
- [[target-repo_docs_understand_defences|docs/understand/defences/]] — 21 files, 3 connected modules
- [[target-repo_k8s|k8s/]] — 23 files, 2 connected modules
- [[target-repo_scenarios|scenarios/]] — 36 files, 13 connected modules
- [[target-repo_scripts|scripts/]] — 88 files, 15 connected modules
- [[target-repo_scripts_audit|scripts/audit/]] — 29 files, 6 connected modules
- [[target-repo_scripts_contracts|scripts/contracts/]] — 47 files, 8 connected modules
- [[target-repo_shared|shared/]] — 26 files, 12 connected modules
- [[target-repo_shared_rules|shared/rules/]] — 27 files, 4 connected modules
- [[target-repo_src|src/]] — 64 files, 21 connected modules
- [[target-repo_src_infrastructure|src/infrastructure/]] — 94 files, 19 connected modules
- [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] — 36 files, 23 connected modules
- [[target-repo_src_infrastructure_http|src/infrastructure/http/]] — 33 files, 19 connected modules
- [[target-repo_src_modules_access|src/modules/access/]] — 21 files, 15 connected modules
- [[target-repo_src_modules_account|src/modules/account/]] — 182 files, 17 connected modules
- [[target-repo_src_modules_account_controllers|src/modules/account/controllers/]] — 44 files, 8 connected modules
- [[target-repo_src_modules_account_services|src/modules/account/services/]] — 36 files, 12 connected modules
- [[target-repo_src_modules_api-keys|src/modules/api-keys/]] — 34 files, 11 connected modules
- [[target-repo_src_modules_audit-logs|src/modules/audit-logs/]] — 23 files, 10 connected modules
- [[target-repo_src_modules_locales|src/modules/locales/]] — 55 files, 8 connected modules
- [[target-repo_src_modules_notes|src/modules/notes/]] — 53 files, 10 connected modules
- [[target-repo_src_modules_observability|src/modules/observability/]] — 44 files, 11 connected modules
- [[target-repo_src_modules_users|src/modules/users/]] — 72 files, 16 connected modules
- [[target-repo_src_modules_users_services|src/modules/users/services/]] — 21 files, 10 connected modules
- [[target-repo_src_modules_webhooks|src/modules/webhooks/]] — 72 files, 13 connected modules
- [[target-repo_ROOT|/ (repository root)]] — 564 files, 22 connected modules
