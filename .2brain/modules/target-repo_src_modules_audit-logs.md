---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/modules/audit-logs/
files: 23
updated: 2026-12-19T06:44:44.891645+00:00
---

# src/modules/audit-logs/

## Purpose

The `audit-logs` module is the queryable, persisted audit trail of who did what, when, and to which row. It stores audit events emitted by the platform's audit logger and serves them back read-only through three views: a tenant's own action history (`GET /audit`), a per-user "who opened my data" list (`GET /account/consultations`), and the platform operator's incident view (`GET /observability/audit`). The audit logger remains the compliance record. This collection is the queryable copy of it.

## Key parts

- **Persistence and retention**
  - `model.ts` defines the Mongoose audit schema, with camelCase fields returned verbatim as `AuditEntryItem`. It has a TTL index for expiry.
  - `config.ts` holds the one setting, retention in days.
  - `repository.ts` is deliberately append-and-read only, with no update or delete. It also holds the scope, keyset-paging and consultation query helpers.
- **Service and presentation**
  - `service.ts` is the persistence sink for emitted audit entries. It also holds the read paths for the operator, tenant staff and the account's own export and consultations. `record` is fail-open (write errors are logged, never thrown). `search` is fail-closed (read errors propagate).
  - `presenter.ts` shapes the operator's view of an entry. The IP address is replaced by a digest, so repeated attempts still correlate without exposing visitor IPs.
- **HTTP surface**
  - `routes.ts` and `controllers/get-audit.ts` serve `GET /audit`, gated on the `read:AuditLog` permission.
  - `account-routes.ts` and `controllers/get-account-consultations.ts` serve `GET /account/consultations`. The caller's id comes from the session, so only their own list can be requested.
  - `openapi.yaml` is the module's API contract fragment.
- **Declarative config**
  - `authorization.yaml` declares read as the only permission.
  - `authorization-roles.yaml` assigns it to roles and audiences.
  - `alerts.yaml` defines the `AuditSinkFailing` alert rule, and `alerts.test.yaml` holds its promtool test cases.
  - Per their headers, `npm run regenerate` merges these files into the shared roles file and the `docker/observability` Prometheus files.
- **Wiring**
  - `module.ts` is the manifest entry. It mounts routes, contributes config and export sections, and installs the audit sink once the module is enabled.
  - `index.ts` is the public barrel, the only surface sibling modules may import.
  - `metrics.ts` declares the module's Prometheus counters.
- **Tests** (`tests/`)
  - Unit tests pin the schema contract, TTL retention and the service's failure asymmetry.
  - Integration tests cover the repository and the operator's `searchIncidents` allow-list.
  - Contract tests exercise both HTTP routes.

## How it connects

- **`src/infrastructure/` (including `adapters/` and `http/`)**: the service is the persistence sink for `@infrastructure/observability/audit` events. The routes and controllers are built on the HTTP layer.
- **`src/modules/observability/`**: `GET /observability/audit` is served from this module's service. `GET /audit` does the same read for a tenant key, which `observability`'s `getObservabilityAuditLogs` does for a platform key. `observability` reaches this module through the barrel, and the `metrics.ts` header says the overview endpoint reads the counters without importing the file.
- **`src/modules/users/`**: the evidence doesn't describe this link in detail. The "who opened my data" list and personal-data export are per-user, so the dependency probably comes from there.
- **`src/modules/account/`**: `account-routes.ts` is mounted beside the `account` router because `account` has no `/consultations` route. `metrics.ts` follows `account`'s metrics convention.
- **`shared/` and the repository root**: authorization roles and alert rules are merged into generated files there by `npm run regenerate`.

## Where to start

- `service.ts`: it shows the sink, the three read paths and the fail-open/fail-closed split.
- `module.ts`: it shows how everything is mounted and enabled. `repository.ts` is a good second read for the append-only storage and paging.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_audit_logs["src/modules/audit-logs/"]
    m_shared["shared/<br/>26 files"]
    m_src["src/<br/>64 files"]
    m_src_infrastructure["src/infrastructure/<br/>94 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_modules_observability["src/modules/observability/<br/>44 files"]
    m_src_modules_users["src/modules/users/<br/>72 files"]
    m_src_modules_audit_logs --- m_shared
    m_src_modules_audit_logs --- m_src
    m_src_modules_audit_logs --- m_src_infrastructure
    m_src_modules_audit_logs --- m_src_infrastructure_adapters
    m_src_modules_audit_logs --- m_src_infrastructure_http
    m_src_modules_audit_logs --- m_src_modules_observability
    m_src_modules_audit_logs --- m_src_modules_users
    style m_src_modules_audit_logs stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_shared|shared/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_modules_observability|src/modules/observability/]] · [[target-repo_src_modules_users|src/modules/users/]]

## Files
- `src/modules/audit-logs/account-routes.ts` — Defines the `/account` router of the `audit-logs` module. It exposes the caller's own list of who opened their data ("consultations"). It is mounted beside the `account` module's own router, the way `addresses` is, because `account` has no `/consultations` route. The header links to `docs/modules/audit-logs.md#the-person-can-see-who-looked`.
- `src/modules/audit-logs/alerts.test.yaml` — Promtool-style unit test cases for the `AuditSinkFailing` alert rule defined in `src/modules/audit-logs/alerts.yaml`. The file holds cases only. `npm run regenerate` joins it into `docker/observability/prometheus.alert-rules.test.yaml`. That root file owns `rule_files` and the evaluation interval.
- `src/modules/audit-logs/alerts.yaml` — Defines the Prometheus alert rules for the audit-logs module. `npm run regenerate` joins this file's groups into `docker/observability/prometheus.alert-rules.yaml`. The file holds rules only. The header and any other groups belong to the root file.
- `src/modules/audit-logs/authorization-roles.yaml` — Declares which permissions the roles and audiences hold from the audit-logs module. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The header points to `docs/understand/authorization-model.md` for background.
- `src/modules/audit-logs/authorization.yaml` — Declares the authorization rules and permission sets for the `audit-logs` module. It defines who can access audit data. The only permission is read access, and nothing in the module can edit an audit row.
- `src/modules/audit-logs/config.ts` — Declares the configuration for the audit-logs module. Its only setting is how long an audit entry is retained, expressed in days.
- `src/modules/audit-logs/controllers/get-account-consultations.ts` — Controller for `GET /account/consultations`, which returns the caller's own "who opened my data" list: one page of when staff opened the caller's data. The caller's id comes from the session and none is read from the request, so only the caller's own list can be requested.
- `src/modules/audit-logs/controllers/get-audit.ts` — Controller for `GET /audit`. It returns a filtered, paged page of the calling tenant's own action history. It serves the same read as `observability`'s `getObservabilityAuditLogs`, reached with a tenant key instead of a platform key. The file's header comment points to the audit-logs service module for why one collection answers both.
- `src/modules/audit-logs/index.ts` — Public barrel for the audit-logs module. Per its doc comment, it is the only surface sibling modules may import. It re-exports the module's service API and model types, so other code never reaches into the module's internal files.
- `src/modules/audit-logs/metrics.ts` — Declares the Prometheus counter(s) owned by the audit-logs module. The counters live in the module rather than in `infrastructure`; the file's header points to `src/modules/account/metrics.ts` for the rationale and for how the overview endpoint reads them without importing this file.
- `src/modules/audit-logs/model.ts` — Defines the Mongoose model for the persisted audit trail. The audit logger remains the compliance record. This collection lets `GET /observability/audit` answer "what has actor X done" from the API. Fields are camelCase and are returned verbatim as `AuditEntryItem` in `openapi.yaml`.
- `src/modules/audit-logs/module.ts` — Manifest entry for the `audit-logs` module, the queryable audit trail of who did what. It mounts the module's HTTP routes, contributes config, personal-data export sections, and installs the persistence sink for audit events once the module is known to be enabled.
- `src/modules/audit-logs/openapi.yaml` — This is the OpenAPI 3.1 contract for the `audit-logs` module. It defines the tenant-facing, read-only view of the action history (who did what, when, to which row). It also defines a per-user "who opened my data" consultations endpoint and the schemas behind both. The module owns this fragment, so removing the module removes its paths, tags and export section.
- `src/modules/audit-logs/presenter.ts` — Defines how the platform operator sees an audit entry. The tenant view returns a stored entry as the repository normalised it. The operator view differs in one way: the IP address is replaced by a digest. Repeated attempts from one address still correlate, and the operator never reads a tenant's visitors' IPs.
- `src/modules/audit-logs/repository.ts` — Repository for the audit log collection. It is deliberately append-and-read only: there is no update or delete, so the application can't edit the trail. Expiry is left to the TTL index on the model. The file also holds the audit trail's own query helpers (scopes, keyset paging, consultation reads).
- `src/modules/audit-logs/routes.ts` — Defines the `/audit` Express router for the audit-logs module. It exposes a single read-only endpoint that returns a tenant's own action history. Access is limited to roles or credentials that hold the `read:AuditLog` permission. It is not meant for the platform operator.
- `src/modules/audit-logs/service.ts` — The audit-log module's service layer. It is the persistence sink for emitted audit entries (`@infrastructure/observability/audit`). It also holds the read paths for the operator's incident view (`GET /observability/audit`), a tenant staff member's audit view (`GET /audit`, gated on `read:AuditLog`), and the account's own data export and consultations screen.
- `src/modules/audit-logs/tests/contract/audit.contract.test.ts` — Contract tests for the two routes the audit-logs module owns: `GET /audit` (staff-facing audit log query) and `GET /account/consultations` (a customer-facing view of who consulted their data). It exercises the real HTTP API against a test database and checks response shapes, filter semantics, and validation (422) behavior.
- `src/modules/audit-logs/tests/integration/incidents.test.ts` — Integration tests for the platform operator's audit read, `searchIncidents`. They pin which audit rows the operator sees (an explicit incident allow-list, not a simple prefix match) and which are withheld because they name what a tenant's customers did. They also check that IP addresses leave only as a keyed digest.
- `src/modules/audit-logs/tests/integration/repository.test.ts` — Integration tests for `auditLogRepository`, run against the in-memory Mongo that `setupTestDb()` provides. They cover appending entries, searching with filter combinations, and a `deep paging` case. That case is described as failing for a capped read without the fix.
- `src/modules/audit-logs/tests/unit/retention.test.ts` — Unit test for the TTL retention of the audit-logs collection. The TTL index is declared from an environment variable read at import time, so the test re-imports the model with a fresh module registry for each case. It checks both the default and a configured retention.
- `src/modules/audit-logs/tests/unit/schema-contract.test.ts` — Unit tests that pin the contract of `auditLogSchema`, which the file's header treats as a compliance artifact. The tests check three things: which fields an entry must carry, which schema options are set (`timestamps: false`, `bufferCommands: false`), and which indexes exist, including the TTL retention index. They inspect the schema definition only and don't touch a database.
- `src/modules/audit-logs/tests/unit/service.test.ts` — Unit tests for `auditLogService` (`src/modules/audit-logs/service.ts`), focused on its deliberate failure asymmetry. `record` is fail-open: it swallows write errors into a log line and never throws. `search` is fail-closed: a failed read propagates to the caller. The repository and logger are mocked so failures can be forced on demand.

---
[[target-repo_INDEX|← target-repo index]]
