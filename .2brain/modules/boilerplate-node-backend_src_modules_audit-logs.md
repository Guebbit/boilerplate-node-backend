---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/audit-logs/
files: 17
updated: 2026-12-29T06:51:10.450582+00:00
---

# src/modules/audit-logs/

## Purpose

The `audit-logs` module is the queryable, persisted audit trail of who did what. It stores audit entries emitted by the infrastructure audit logger and keeps them for a configurable number of days, with expiry handled by a TTL index on the collection. The trail is read-only through the API. One collection serves three readers: a tenant's own staff (`GET /audit`, gated on `read:AuditLog`), the platform operator across tenants (`GET /observability/audit`, owned by the `observability` module), and individual people (`GET /account/consultations`). Individuals see only that staff opened their data, never who did it.

## Key parts

- **Module wiring**
  - `module.ts` is the manifest entry.
  - `index.ts` is the public barrel and the only surface sibling modules may import.
  - `config.ts` holds the single setting, retention in days.
- **Persistence**
  - `model.ts` is the Mongoose model. Its fields are camelCase and are returned verbatim as `AuditEntryItem` in the OpenAPI contract.
  - `repository.ts` is append-and-read only, with no update or delete. It adds scope fragments and specialised reads for the audit routes and the account data export.
  - `service.ts` is the persistence sink for emitted audit entries. It also holds the read paths for the operator view, the tenant staff view, the account data export and the consultations screen.
- **HTTP surface**
  - `routes.ts` defines the `/audit` router, which exposes one read-only endpoint.
  - `account-routes.ts` defines the `/account` router with `/consultations`. It is mounted beside `account`'s own router because `account` has no such route.
  - `controllers/get-audit.ts` serves `GET /audit`.
  - `controllers/get-account-consultations.ts` serves `GET /account/consultations`. It takes the user id from the auth context, never from the request.
  - `openapi.yaml` is the OpenAPI 3.1 contract. It also declares the module's section of the account data export.
  - `presenter.ts` renders the operator's view of an entry. The tenant view is the stored entry as the repository normalised it. The operator view replaces the IP address with a digest, so repeated attempts from one address still correlate.
- **Authorization**
  - `authorization.yaml` defines the one permission, reading the audit trail, and bundles it into a named set. There is no write permission.
  - `authorization-roles.yaml` says which roles and audiences hold that permission. It is merged into `shared/rules/authorization-roles.generated.yaml` by `npm run regenerate`.
- **Observability**
  - `metrics.ts` declares the module's Prometheus counters. They live in the module rather than in `infrastructure`.
  - `alerts.yaml` defines the `AuditSinkFailing` alert rule.
  - `alerts.test.yaml` holds promtool-style test cases for that rule.
  - `npm run regenerate` joins both alert files into the root files under `docker/observability/`.

## How it connects

- **`src/infrastructure/observability/`**: `service.ts` is the persistence sink for the audit entries emitted through `@infrastructure/observability/audit`. The audit logger remains the compliance record, and this collection makes it queryable.
- **`src/modules/observability/`**: the operator's `GET /observability/audit` is owned there, but it reads from this module's collection. `get-audit.ts` serves the same read with a tenant key instead of a platform key.
- **`src/modules/account/`**: `account-routes.ts` is mounted next to `account`'s router to add `/consultations`. The module also contributes a section to the account data export. `metrics.ts` follows the pattern in `src/modules/account/metrics.ts`.
- **Other `src/infrastructure/` areas and `src/kernel/`**: the module is linked to `config`, `http`, `persistence` and `adapters` in the dependency graph. The files given here don't show the details of how it uses them.
- **Repository root**: `npm run regenerate` merges the module's YAML files (authorization roles, alert rules and alert tests) into generated root files.

## Where to start

- `module.ts`: it explains the three readers, the retention model and the gating on `read:AuditLog`.
- `service.ts`: it holds the sink and all the read paths, so it shows how the single collection serves each audience. Read `repository.ts` next to see the append-and-read-only constraint.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_audit_logs["src/modules/audit-logs/"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_account["src/modules/account/<br/>70 files"]
    m_src_modules_observability["src/modules/observability/<br/>29 files"]
    m_src_modules_audit_logs --- m_src_infrastructure
    m_src_modules_audit_logs --- m_src_infrastructure_adapters
    m_src_modules_audit_logs --- m_src_infrastructure_config
    m_src_modules_audit_logs --- m_src_infrastructure_http
    m_src_modules_audit_logs --- m_src_infrastructure_observability
    m_src_modules_audit_logs --- m_src_infrastructure_persistence
    m_src_modules_audit_logs --- m_src_kernel
    m_src_modules_audit_logs --- m_src_modules_account
    m_src_modules_audit_logs --- m_src_modules_observability
    style m_src_modules_audit_logs stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_observability|src/modules/observability/]]

## Files
- `src/modules/audit-logs/account-routes.ts` — Defines the `/account` router of the `audit-logs` module. It exposes the caller's own list of who opened their data ("consultations"). It is mounted beside `account`'s own router, in the same way as `addresses`, because `account` has no `/consultations` route. Further documentation is in `docs/modules/audit-logs.md#the-person-can-see-who-looked`.
- `src/modules/audit-logs/alerts.test.yaml` — Promtool-style unit test cases for the `AuditSinkFailing` alert rule defined in `src/modules/audit-logs/alerts.yaml`. The file holds cases only. `npm run regenerate` joins it into `docker/observability/prometheus.alert-rules.test.yaml`. That root file owns `rule_files` and the evaluation interval.
- `src/modules/audit-logs/alerts.yaml` — Defines the Prometheus alert rules for the audit-logs module. `npm run regenerate` joins this file's groups into `docker/observability/prometheus.alert-rules.yaml`. The file holds rules only. The header and any other groups belong to the root file.
- `src/modules/audit-logs/authorization-roles.yaml` — Declares which permissions the roles and audiences hold from the audit-logs module. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The header points to `docs/understand/authorization-model.md` for background.
- `src/modules/audit-logs/authorization.yaml` — Declares the authorization rules and permission sets for the `audit-logs` module. It defines one permission, reading the audit trail, and bundles it into a named set. The file exposes no write permission, because audit rows are never edited.
- `src/modules/audit-logs/config.ts` — Declares the configuration for the audit-logs module. Its only setting is how long an audit entry is retained, expressed in days.
- `src/modules/audit-logs/controllers/get-account-consultations.ts` — Controller for `GET /account/consultations`: returns the caller's own "who opened my data" list, meaning one page of when staff opened the caller's data. It takes the user id from the auth context and never from the request, so a caller can only ask for their own list.
- `src/modules/audit-logs/controllers/get-audit.ts` — Controller for `GET /audit`. It returns a filtered, paged page of the calling tenant's own action history. It serves the same read as `observability`'s `getObservabilityAuditLogs`, reached with a tenant key instead of a platform key. The file's header comment points to the audit-logs service module for why one collection answers both.
- `src/modules/audit-logs/index.ts` — Public barrel for the audit-logs module. Per its doc comment, it is the only surface sibling modules may import. It re-exports the module's service API and its model types, so consumers never reach into internal files.
- `src/modules/audit-logs/metrics.ts` — Declares the Prometheus counter(s) owned by the audit-logs module. The counters live in the module rather than in `infrastructure`; the file's header points to `src/modules/account/metrics.ts` for the rationale and for how the overview endpoint reads them without importing this file.
- `src/modules/audit-logs/model.ts` — Defines the Mongoose model for the persisted audit trail. The audit logger remains the compliance record. This collection lets `GET /observability/audit` answer "what has actor X done" from the API. Fields are camelCase and are returned verbatim as `AuditEntryItem` in `openapi.yaml`.
- `src/modules/audit-logs/module.ts` — Manifest entry for the `audit-logs` module, the queryable audit trail of who did what, retained for the window enforced by a TTL index on the collection. It serves three readers from one collection: a tenant's own staff (`GET /audit`, gated on `read:AuditLog`), the platform operator across tenants (`GET /observability/audit`, owned by the `observability` module), and individual people (`GET /account/consultations`, showing only that staff opened their data, never who).
- `src/modules/audit-logs/openapi.yaml` — This is the OpenAPI 3.1 contract for the `audit-logs` module. It defines the tenant-facing, read-only audit trail endpoints and the schemas they use. It also declares the module's section of the account data export, so removing the module removes that section.
- `src/modules/audit-logs/presenter.ts` — Defines how the platform operator sees an audit entry. The tenant view returns a stored entry as the repository normalised it. The operator view differs in one way: the IP address is replaced by a digest. Repeated attempts from one address still correlate, and the operator never reads a tenant's visitors' IPs.
- `src/modules/audit-logs/repository.ts` — Audit log repository. It is append-and-read only. It has no update or delete, so the application cannot edit the trail, and expiry is left to the TTL index on the model. Besides the shared create/search pair, it provides the scope fragments and specialised reads that the audit routes and the account data export need.
- `src/modules/audit-logs/routes.ts` — Defines the `/audit` Express router for the audit-logs module. It exposes a single read-only endpoint that returns a tenant's own action history. Access is limited to roles or credentials that hold the `read:AuditLog` permission. It is not meant for the platform operator.
- `src/modules/audit-logs/service.ts` — The audit-log module's service layer. It is the persistence sink for emitted audit entries (`@infrastructure/observability/audit`). It also holds the read paths for the operator's incident view (`GET /observability/audit`), a tenant staff member's audit view (`GET /audit`, gated on `read:AuditLog`), and the account's own data export and consultations screen.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
