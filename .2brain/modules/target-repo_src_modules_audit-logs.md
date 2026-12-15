---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/modules/audit-logs/
files: 23
updated: 2026-12-14T14:24:51.591022+00:00
---

# src/modules/audit-logs/

## Purpose

The `audit-logs` module is the queryable, persisted audit trail of who did what. It stores audit events emitted by the platform's audit logger and serves them back through read-only views: a tenant's own action history (`GET /audit`), a platform-operator incident view (`GET /observability/audit`), and a per-user "who opened my data" list (`GET /account/consultations`). The collection is append-and-read only, so nothing in the application can edit or delete an audit row.

## Key parts

- **Module wiring** (`module.ts`, `index.ts`, `config.ts`): `module.ts` is the manifest entry. It mounts the routes, contributes config and personal-data export sections, and installs the persistence sink once the module is enabled. `index.ts` is the only surface sibling modules may import. `config.ts` has one setting, the retention period in days.
- **Persistence** (`model.ts`, `repository.ts`): The Mongoose model is the stored audit trail, with a TTL index for expiry. The repository has no update or delete. It holds the query helpers for time window, metadata flag, keyset pagination and consultation reads.
- **Service and presenter** (`service.ts`, `presenter.ts`): The service has a fail-open `record` (write errors are logged and swallowed) and a fail-closed `search` (read errors propagate). It also serves the operator incident view, the tenant staff view and the data-subject views. The presenter replaces the IP with a keyed digest in the operator view, so repeated attempts still correlate.
- **HTTP layer** (`routes.ts`, `account-routes.ts`, `controllers/`, `openapi.yaml`): `/audit` needs the `read:AuditLog` permission. `/account/consultations` takes the caller's id from the session only. The account router is mounted beside the `account` module's own router, since `account` has no `/consultations` route. `openapi.yaml` is this module's own contract fragment.
- **Authorization** (`authorization.yaml`, `authorization-roles.yaml`): Read is the only permission. The roles file is merged into `shared/rules/authorization-roles.generated.yaml` by `npm run regenerate`.
- **Observability** (`metrics.ts`, `alerts.yaml`, `alerts.test.yaml`): The module owns its Prometheus counters. `alerts.yaml` holds the `AuditSinkFailing` rule and `alerts.test.yaml` holds its promtool-style cases. `npm run regenerate` joins both into the files under `docker/observability/`.
- **Tests** (`tests/`): Contract tests for both routes, integration tests for the repository and the operator incident allow-list, and unit tests for the retention TTL, the schema contract and the service's failure asymmetry.

## How it connects

- **`observability`**: The operator view (`GET /observability/audit`, `getObservabilityAuditLogs`) reads from this module's service. `GET /audit` is the same read reached with a tenant key. The sink installed here persists events that come from `@infrastructure/observability/audit`.
- **`access`**: The tenant-facing `/audit` route is gated by the `read:AuditLog` permission, declared in this module's authorization YAML. The authorization model itself lives outside the module.
- **`users`**: The module is connected to `users` in the dependency graph. The evidence doesn't say how. Note that the `system.user.*` audit actions carry customer ids, which is why the incident view is filtered.
- **`infrastructure` (including `http` and `adapters`)**: The module uses the audit event sink from `@infrastructure/observability/audit` and the shared HTTP plumbing. Its metrics live in the module itself instead of in `infrastructure`.
- **`shared/` and repository root**: `npm run regenerate` merges the module's authorization roles, alert rules and alert tests into generated or root files, in `shared/rules/` and `docker/observability/`.

## Where to start

- `service.ts`: all the read and write paths are here, along with the fail-open and fail-closed behavior.
- `module.ts`: shows how the module is registered, what it mounts, and how the sink is installed.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_audit_logs["src/modules/audit-logs/"]
    m_scripts["scripts/<br/>88 files"]
    m_shared["shared/<br/>26 files"]
    m_src["src/<br/>64 files"]
    m_src_infrastructure["src/infrastructure/<br/>94 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_modules_access["src/modules/access/<br/>21 files"]
    m_src_modules_observability["src/modules/observability/<br/>44 files"]
    m_src_modules_users["src/modules/users/<br/>72 files"]
    m_src_modules_audit_logs --- m_scripts
    m_src_modules_audit_logs --- m_shared
    m_src_modules_audit_logs --- m_src
    m_src_modules_audit_logs --- m_src_infrastructure
    m_src_modules_audit_logs --- m_src_infrastructure_adapters
    m_src_modules_audit_logs --- m_src_infrastructure_http
    m_src_modules_audit_logs --- m_src_modules_access
    m_src_modules_audit_logs --- m_src_modules_observability
    m_src_modules_audit_logs --- m_src_modules_users
    style m_src_modules_audit_logs stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scripts|scripts/]] · [[target-repo_shared|shared/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_modules_access|src/modules/access/]] · [[target-repo_src_modules_observability|src/modules/observability/]] · [[target-repo_src_modules_users|src/modules/users/]]

## Files
- `src/modules/audit-logs/account-routes.ts` — Defines the `/account` router of the `audit-logs` module. It exposes the caller's own list of who opened their data ("consultations"). It is mounted beside the `account` module's own router, the way `addresses` is, because `account` has no `/consultations` route. The header links to `docs/modules/audit-logs.md#the-person-can-see-who-looked`.
- `src/modules/audit-logs/alerts.test.yaml` — Promtool-style unit test cases for the `AuditSinkFailing` alert rule defined in `src/modules/audit-logs/alerts.yaml`. The file holds cases only. `npm run regenerate` joins it into `docker/observability/prometheus.alert-rules.test.yaml`. That root file owns `rule_files` and the evaluation interval.
- `src/modules/audit-logs/alerts.yaml` — Defines the Prometheus alert rules for the audit-logs module. `npm run regenerate` joins this file's groups into `docker/observability/prometheus.alert-rules.yaml`. The file holds rules only. The header and any other groups belong to the root file.
- `src/modules/audit-logs/authorization-roles.yaml` — Declares which permissions the roles and audiences hold from the audit-logs module. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The header points to `docs/understand/authorization-model.md` for background.
- `src/modules/audit-logs/authorization.yaml` — Declares the authorization rules and permission sets for the `audit-logs` module. It defines who can access audit data. The only permission is read access, and nothing in the module can edit an audit row.
- `src/modules/audit-logs/config.ts` — Declares the configuration for the audit-logs module. Its only setting is how long an audit entry is retained, expressed in days.
- `src/modules/audit-logs/controllers/get-account-consultations.ts` — Controller for `GET /account/consultations`, which returns the caller's own "who opened my data" list: one page of when staff opened the caller's data. The caller's id comes from the session and none is read from the request, so only the caller's own list can be requested.
- `src/modules/audit-logs/controllers/get-audit.ts` — Controller for `GET /audit`. It returns a filtered, paged page of the calling tenant's own action history. It serves the same read as `observability`'s `getObservabilityAuditLogs`, reached with a tenant key instead of a platform key. The file's header comment points to the audit-logs service module for why one collection answers both.
- `src/modules/audit-logs/index.ts` — Public barrel for the audit-logs module. It is the only surface that sibling modules may import. It re-exports the module's service and model types, so consumers never reach into internal files. The header comment says `module.ts` registers the write path from its `onRegistered` hook.
- `src/modules/audit-logs/metrics.ts` — Declares the Prometheus counter(s) owned by the audit-logs module. The counters live in the module rather than in `infrastructure`; the file's header points to `src/modules/account/metrics.ts` for the rationale and for how the overview endpoint reads them without importing this file.
- `src/modules/audit-logs/model.ts` — Defines the Mongoose model for the persisted audit trail. The audit logger remains the compliance record. This collection lets `GET /observability/audit` answer "what has actor X done" from the API. Fields are camelCase and are returned verbatim as `AuditEntryItem` in `openapi.yaml`.
- `src/modules/audit-logs/module.ts` — Manifest entry for the `audit-logs` module, the queryable audit trail of who did what. It mounts the module's HTTP routes, contributes config, personal-data export sections, and installs the persistence sink for audit events once the module is known to be enabled.
- `src/modules/audit-logs/openapi.yaml` — This is the OpenAPI 3.1 contract for the `audit-logs` module. It defines the tenant-facing, read-only view of the action history (who did what, when, to which row). It also defines a per-user "who opened my data" consultations endpoint and the schemas behind both. The module owns this fragment, so removing the module removes its paths, tags and export section.
- `src/modules/audit-logs/presenter.ts` — Defines how the platform operator sees an audit entry. The tenant view returns a stored entry as the repository normalised it. The operator view differs in one way: the IP address is replaced by a digest. Repeated attempts from one address still correlate, and the operator never reads a tenant's visitors' IPs.
- `src/modules/audit-logs/repository.ts` — Repository for the audit log collection. It is deliberately append-and-read only: there is no update or delete, because an audit trail editable from the application isn't an audit trail. Expiry is left to the TTL index on the model. The file also holds the audit-specific query helpers (time window, metadata flag, keyset pagination, consultation reads).
- `src/modules/audit-logs/routes.ts` — Defines the `/audit` Express router for the audit-logs module. It exposes a single read-only endpoint that returns a tenant's own action history. Access is limited to roles or credentials that hold the `read:AuditLog` permission. It is not meant for the platform operator.
- `src/modules/audit-logs/service.ts` — The audit-logs module's service layer. It persists audit entries emitted by `@infrastructure/observability/audit` (the sink) and serves the read paths: the platform operator's incident view (`GET /observability/audit`), a tenant staff member's audit view (`GET /audit`, gated on `read:AuditLog`), and the data-subject views of an account's own entries and "who consulted my data" consultations.
- `src/modules/audit-logs/tests/contract/audit.contract.test.ts` — Contract tests for the two routes the audit-logs module owns: `GET /audit` (staff-facing audit log query) and `GET /account/consultations` (a customer-facing view of who consulted their data). It exercises the real HTTP API against a test database and checks response shapes, filter semantics, and validation (422) behavior.
- `src/modules/audit-logs/tests/integration/incidents.test.ts` — Integration tests for the platform operator's audit read, `auditLogService.searchIncidents`. They pin which audit rows the operator sees (an incident allow-list) and which are withheld, spelling out each action string and outcome. The file's header comment explains why: a prefix match alone would be wrong, because failed logins live under `auth.*` and `system.user.*` carries customer ids. The tests also check that IP addresses leave only as a keyed digest.
- `src/modules/audit-logs/tests/integration/repository.test.ts` — Integration tests for `auditLogRepository` running against the in-memory Mongo that `setupTestDb()` provides. They cover creating entries, searching them, and combining filters. They also cover the time-window bounds (`since`/`until`) and a `deep paging` case that a capped read would fail.
- `src/modules/audit-logs/tests/unit/retention.test.ts` — Unit test for the TTL retention of the audit-logs collection. The TTL index is declared from an environment variable read at import time, so the test re-imports the model with a fresh module registry for each case. It checks both the default and a configured retention.
- `src/modules/audit-logs/tests/unit/schema-contract.test.ts` — Unit tests that pin the contract of `auditLogSchema`, which the file's header treats as a compliance artifact. The tests check three things: which fields an entry must carry, which schema options are set (`timestamps: false`, `bufferCommands: false`), and which indexes exist, including the TTL retention index. They inspect the schema definition only and don't touch a database.
- `src/modules/audit-logs/tests/unit/service.test.ts` — Unit tests for `auditLogService` (`src/modules/audit-logs/service.ts`), focused on its deliberate failure asymmetry. `record` is fail-open: it swallows write errors into a log line and never throws. `search` is fail-closed: a failed read propagates to the caller. The repository and logger are mocked so failures can be forced on demand.

---
[[target-repo_INDEX|← target-repo index]]
