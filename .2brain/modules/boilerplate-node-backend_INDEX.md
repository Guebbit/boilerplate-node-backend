---
tags:
  - 2brain
  - 2brain/index
  - project/boilerplate-node-backend
type: index
modules: 30
updated: 2026-12-29T06:52:48.559200+00:00
---

# boilerplate-node-backend

`boilerplate-node-backend` appears to be a Node.js backend starter. Its application code is in `src/`, which is split into `app/`, `kernel/`, `infrastructure/` and `modules/`. `infrastructure/` holds the technical layers: adapters, config, HTTP, observability and persistence. `modules/` holds the feature areas: account (with controllers, services and session handling), users, access, api-keys, personal-tokens, notes, locales, webhooks, audit-logs and observability. Alongside `src/`, a `shared/` directory and a large `scripts/` directory cover audit, contract and docs tooling.

## Module map
```mermaid
flowchart LR
    m_scripts["scripts/<br/>77 files"]
    m_scripts_audit["scripts/audit/<br/>27 files"]
    m_scripts_contracts["scripts/contracts/<br/>49 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_shared["shared/<br/>35 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules["src/modules/<br/>15 files"]
    m_src_modules_access["src/modules/access/<br/>18 files"]
    m_src_modules_account["src/modules/account/<br/>70 files"]
    m_src_modules_account_controllers["src/modules/account/controllers/<br/>44 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>38 files"]
    m_src_modules_account_session["src/modules/account/session/<br/>20 files"]
    m_src_modules_api_keys["src/modules/api-keys/<br/>24 files"]
    m_src_modules_audit_logs["src/modules/audit-logs/<br/>17 files"]
    m_src_modules_locales["src/modules/locales/<br/>40 files"]
    m_src_modules_notes["src/modules/notes/<br/>42 files"]
    m_src_modules_observability["src/modules/observability/<br/>29 files"]
    m_src_modules_personal_tokens["src/modules/personal-tokens/<br/>24 files"]
    m_src_modules_users["src/modules/users/<br/>38 files"]
    m_src_modules_users_services["src/modules/users/services/<br/>22 files"]
    m_src_modules_webhooks["src/modules/webhooks/<br/>40 files"]
    m_src_modules_webhooks_controllers["src/modules/webhooks/controllers/<br/>14 files"]
    m_root["/ (repository root)<br/>121 files"]
    m_scripts --- m_src_infrastructure
    m_scripts --- m_src_infrastructure_adapters
    m_scripts --- m_src_infrastructure_config
    m_scripts --- m_src_kernel
    m_scripts_docs --- m_src_infrastructure
    m_scripts_docs --- m_src_infrastructure_adapters
    m_scripts_docs --- m_src_infrastructure_http
    m_src_infrastructure --- m_src_infrastructure_adapters
    m_src_infrastructure --- m_src_infrastructure_config
    m_src_infrastructure --- m_src_infrastructure_http
    m_src_infrastructure --- m_src_infrastructure_observability
    m_src_infrastructure --- m_src_infrastructure_persistence
    m_src_infrastructure --- m_src_kernel
    m_src_infrastructure --- m_src_modules_access
    m_src_infrastructure --- m_src_modules_account
    m_src_infrastructure --- m_src_modules_account_services
    m_src_infrastructure --- m_src_modules_account_session
    m_src_infrastructure --- m_src_modules_api_keys
    m_src_infrastructure --- m_src_modules_personal_tokens
    m_src_infrastructure --- m_src_modules_users
    m_src_infrastructure --- m_src_modules_webhooks
    m_src_infrastructure_adapters --- m_src_infrastructure_config
    m_src_infrastructure_adapters --- m_src_infrastructure_http
    m_src_infrastructure_adapters --- m_src_infrastructure_observability
    m_src_infrastructure_adapters --- m_src_infrastructure_persistence
    m_src_infrastructure_adapters --- m_src_kernel
    m_src_infrastructure_adapters --- m_src_modules_access
    m_src_infrastructure_adapters --- m_src_modules_account
    m_src_infrastructure_adapters --- m_src_modules_account_services
    m_src_infrastructure_adapters --- m_src_modules_account_session
    m_src_infrastructure_adapters --- m_src_modules_api_keys
    m_src_infrastructure_adapters --- m_src_modules_personal_tokens
    m_src_infrastructure_adapters --- m_src_modules_users
    m_src_infrastructure_adapters --- m_src_modules_webhooks
    m_src_infrastructure_config --- m_src_infrastructure_http
    m_src_infrastructure_config --- m_src_infrastructure_observability
    m_src_infrastructure_config --- m_src_infrastructure_persistence
    m_src_infrastructure_config --- m_src_kernel
    m_src_infrastructure_config --- m_src_modules_access
    m_src_infrastructure_config --- m_src_modules_account
    m_src_infrastructure_config --- m_src_modules_account_services
    m_src_infrastructure_config --- m_src_modules_account_session
    m_src_infrastructure_config --- m_src_modules_api_keys
    m_src_infrastructure_config --- m_src_modules_personal_tokens
    m_src_infrastructure_config --- m_src_modules_users
    m_src_infrastructure_http --- m_src_infrastructure_observability
    m_src_infrastructure_http --- m_src_infrastructure_persistence
    m_src_infrastructure_http --- m_src_kernel
    m_src_infrastructure_http --- m_src_modules_access
    m_src_infrastructure_http --- m_src_modules_account
    m_src_infrastructure_http --- m_src_modules_account_services
    m_src_infrastructure_http --- m_src_modules_account_session
    m_src_infrastructure_http --- m_src_modules_api_keys
    m_src_infrastructure_http --- m_src_modules_personal_tokens
    m_src_infrastructure_http --- m_src_modules_users
    m_src_infrastructure_http --- m_src_modules_webhooks
    m_src_infrastructure_observability --- m_src_infrastructure_persistence
    m_src_infrastructure_observability --- m_src_kernel
    m_src_infrastructure_observability --- m_src_modules_account
    m_src_infrastructure_observability --- m_src_modules_users
    m_src_infrastructure_persistence --- m_src_kernel
    m_src_infrastructure_persistence --- m_src_modules_account
    m_src_kernel --- m_src_modules_access
    m_src_kernel --- m_src_modules_account
    m_src_kernel --- m_src_modules_account_services
    m_src_kernel --- m_src_modules_account_session
    m_src_kernel --- m_src_modules_api_keys
    m_src_kernel --- m_src_modules_personal_tokens
    m_src_kernel --- m_src_modules_users
    m_src_kernel --- m_src_modules_webhooks
```

_133 lower-traffic connection(s) hidden to keep the diagram readable._

## Modules
- [[boilerplate-node-backend_scripts|scripts/]] — 77 files, 14 connected modules
- [[boilerplate-node-backend_scripts_audit|scripts/audit/]] — 27 files, 4 connected modules
- [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] — 49 files, 8 connected modules
- [[boilerplate-node-backend_scripts_docs|scripts/docs/]] — 20 files, 13 connected modules
- [[boilerplate-node-backend_shared|shared/]] — 35 files, 8 connected modules
- [[boilerplate-node-backend_src_app|src/app/]] — 17 files, 10 connected modules
- [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] — 37 files, 27 connected modules
- [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] — 36 files, 26 connected modules
- [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] — 20 files, 25 connected modules
- [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] — 33 files, 26 connected modules
- [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] — 20 files, 23 connected modules
- [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] — 20 files, 21 connected modules
- [[boilerplate-node-backend_src_kernel|src/kernel/]] — 15 files, 26 connected modules
- [[boilerplate-node-backend_src_modules|src/modules/]] — 15 files, 8 connected modules
- [[boilerplate-node-backend_src_modules_access|src/modules/access/]] — 18 files, 16 connected modules
- [[boilerplate-node-backend_src_modules_account|src/modules/account/]] — 70 files, 19 connected modules
- [[boilerplate-node-backend_src_modules_account_controllers|src/modules/account/controllers/]] — 44 files, 11 connected modules
- [[boilerplate-node-backend_src_modules_account_services|src/modules/account/services/]] — 38 files, 15 connected modules
- [[boilerplate-node-backend_src_modules_account_session|src/modules/account/session/]] — 20 files, 15 connected modules
- [[boilerplate-node-backend_src_modules_api-keys|src/modules/api-keys/]] — 24 files, 15 connected modules
- [[boilerplate-node-backend_src_modules_audit-logs|src/modules/audit-logs/]] — 17 files, 10 connected modules
- [[boilerplate-node-backend_src_modules_locales|src/modules/locales/]] — 40 files, 9 connected modules
- [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]] — 42 files, 11 connected modules
- [[boilerplate-node-backend_src_modules_observability|src/modules/observability/]] — 29 files, 12 connected modules
- [[boilerplate-node-backend_src_modules_personal-tokens|src/modules/personal-tokens/]] — 24 files, 15 connected modules
- [[boilerplate-node-backend_src_modules_users|src/modules/users/]] — 38 files, 18 connected modules
- [[boilerplate-node-backend_src_modules_users_services|src/modules/users/services/]] — 22 files, 12 connected modules
- [[boilerplate-node-backend_src_modules_webhooks|src/modules/webhooks/]] — 40 files, 14 connected modules
- [[boilerplate-node-backend_src_modules_webhooks_controllers|src/modules/webhooks/controllers/]] — 14 files, 4 connected modules
- [[boilerplate-node-backend_ROOT|/ (repository root)]] — 121 files, 29 connected modules
