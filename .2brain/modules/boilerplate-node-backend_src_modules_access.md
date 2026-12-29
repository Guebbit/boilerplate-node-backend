---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/access/
files: 18
updated: 2026-12-29T06:49:59.481257+00:00
---

# src/modules/access/

## Purpose

The `access` module stores and enforces the authorization model: which sites (tenants) exist and who holds which role where. It is deliberately routeless and exposes no URLs. It is the domain that `kernel/permissions.ts` and `kernel/ability.ts` query. The database records only *who* has a role. What a role grants lives in `shared/rules/authorization-roles.generated.yaml`.

## Key parts

- **Storage** (`model.ts`, `repository.ts`): `model.ts` defines the two Mongoose collections, `Tenant` and `Membership`. `repository.ts` is the only data-access layer and only shapes queries. All invariants live in `services/`.
- **Services** (`services/`): `index.ts` publishes a single `accessService` object for everything that reads or writes the database. It combines three files:
  - `grants.ts` decides who may grant or revoke which role. A grant is refused if the role isn't declared in the right scope, is never assignable, or the granter lacks `assign:Role`.
  - `memberships.ts` handles tenants, who holds which role in tenant or platform scope, and the writes that change it. A role lives only in the membership row.
  - `protection.ts` makes the "protection of people" rule apply. An account holding a staff role can be changed only by a holder of `assign:Role`. Otherwise it returns a `403 ROLE_MANAGEMENT_REQUIRED` and records the refusal in the audit trail.
- **Domain rules** (`domain/`): `protection.ts` is the pure rule for whether a caller may change a given account. It does no I/O, and lint keeps it free of Express and Mongoose.
- **Audit** (`audit.ts`, `services/role-audit.ts`): Only role grants and revocations are audited, under `access.`-prefixed actions registered by type augmentation. `role-audit.ts` gives grant, revoke and refused-attempt rows a consistent shape.
- **Declarative rules** (`authorization.yaml`, `authorization-roles.yaml`): These define the `assign:Role` permission, its permission set, and the permissions the `admin` role holds. `npm run regenerate` merges the roles file into the shared generated file.
- **Contracts** (`openapi.yaml`, `openapi.root.yaml`): `openapi.yaml` is components-only (`paths: {}`) and defines the authorization schemas, one personal-data section and one error code. `openapi.root.yaml` adds the caller's abilities to the root `AccountView` schema returned by `GET /account`.
- **Module wiring** (`module.ts`, `index.ts`): `module.ts` is the manifest entry. It registers the module and contributes a roles section to personal data, which is both exported and erased. `index.ts` is the public barrel and the only surface sibling modules may import.
- **Operations and tests** (`scripts/bootstrap-access.ts`, `tests/factories.ts`):
  - `bootstrap-access.ts` runs as `npm run tool -- access:bootstrap`. It idempotently upserts the default deployment tenant and runs as the `setup` service in `compose.production.yaml` before the app, worker and cron start.
  - `tests/factories.ts` lets sibling modules' tests reach the storage and seed memberships despite the import boundary.

## How it connects

- **`src/kernel/`**: The kernel's permission and ability code queries this module's membership data to decide what a caller may do.
- **`shared/`**: Role definitions are read from `shared/rules/authorization-roles.generated.yaml`, which the module's YAML files feed through `npm run regenerate`.
- **`src/modules/account/`**: The account module carries this module's authorization schemas on `GET /account`, the sign-in answers and the refresh answer. The role list is this module's section of the account data export.
- **`src/modules/users/`**: `users` and the money modules use the pure domain protection rules without a lookup. Siblings import only through `index.ts`.
- **`src/infrastructure/`**: The module uses infrastructure for persistence and its audit trail (`recordAudit`).
- **`compose.production.yaml`**: The bootstrap script runs as its `setup` service at the repository root.

## Where to start

- `src/modules/access/index.ts`: shows exactly what the module exposes to the rest of the codebase.
- `src/modules/access/model.ts`: explains the data model, and why roles are stored as memberships but defined in shared YAML.

Then read `services/index.ts` for the operations built on that model.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_access["src/modules/access/"]
    m_scripts["scripts/<br/>77 files"]
    m_shared["shared/<br/>35 files"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_account["src/modules/account/<br/>70 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>38 files"]
    m_src_modules_account_session["src/modules/account/session/<br/>20 files"]
    m_src_modules_api_keys["src/modules/api-keys/<br/>24 files"]
    m_src_modules_personal_tokens["src/modules/personal-tokens/<br/>24 files"]
    m_src_modules_users["src/modules/users/<br/>38 files"]
    m_src_modules_users_services["src/modules/users/services/<br/>22 files"]
    m_src_modules_access --- m_scripts
    m_src_modules_access --- m_shared
    m_src_modules_access --- m_src_infrastructure
    m_src_modules_access --- m_src_infrastructure_adapters
    m_src_modules_access --- m_src_infrastructure_config
    m_src_modules_access --- m_src_infrastructure_http
    m_src_modules_access --- m_src_infrastructure_observability
    m_src_modules_access --- m_src_kernel
    m_src_modules_access --- m_src_modules_account
    m_src_modules_access --- m_src_modules_account_services
    m_src_modules_access --- m_src_modules_account_session
    m_src_modules_access --- m_src_modules_api_keys
    m_src_modules_access --- m_src_modules_personal_tokens
    m_src_modules_access --- m_src_modules_users
    m_src_modules_access --- m_src_modules_users_services
    style m_src_modules_access stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_shared|shared/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_account_services|src/modules/account/services/]] · [[boilerplate-node-backend_src_modules_account_session|src/modules/account/session/]] · [[boilerplate-node-backend_src_modules_api-keys|src/modules/api-keys/]] · [[boilerplate-node-backend_src_modules_personal-tokens|src/modules/personal-tokens/]] · [[boilerplate-node-backend_src_modules_users|src/modules/users/]] · … and 1 more

## Files
- `src/modules/access/audit.ts` — Declares the audit actions emitted by the access module. Only role grants and revocations are audited, since they are the events that change what someone may do. The `access.` prefix lets a compliance query find them. Actions are registered by type augmentation, not through a shared enum.
- `src/modules/access/authorization-roles.yaml` — Declares which permissions the `admin` role holds from the `access` module. Per its header comment, `npm run regenerate` merges it into `shared/rules/authorization-roles.generated.yaml`. The authorization model is described in `docs/understand/authorization-model.md`.
- `src/modules/access/authorization.yaml` — Declares the authorization rules and permission sets for the `access` module's role management. It defines a single permission, `assign:Role`, which protects people (staff accounts) rather than customer data, and bundles it into a permission set.
- `src/modules/access/domain/index.ts` — Barrel file for the Access module's domain layer. It re-exports the pure protection rules so other modules can import them from one place. Its header states that the layer contains only pure rules, enforced by lint to be free of Express, Mongoose and every tier. It also says `users` and the money modules use these rules without a lookup.
- `src/modules/access/domain/protection.ts` — Holds the pure rule for protecting staff accounts: may a caller change a given account? It does no I/O. The lookup that supplies its inputs lives in `src/modules/access/services/protection.ts`. The rule is documented at `docs/modules/access.md#protecting-people`.
- `src/modules/access/index.ts` — Public barrel for the `access` module. It is the only surface sibling modules may import from. It re-exports the module's services and pure domain rules, and exposes the model types without their runtime schemas.
- `src/modules/access/model.ts` — Defines the two Mongoose collections that store the authorization model: `Tenant` (the sites) and `Membership` (who holds which role where). The module is deliberately routeless. It is the domain that the kernel's permission, ability and query code ask about, not the asking itself. Role definitions are not stored here. They live in `shared/rules/authorization-roles.generated.yaml`, so the database holds only *who* has a role, never *what* a role grants.
- `src/modules/access/module.ts` — Manifest entry for the `access` module, which owns the tenant and membership collections (the identity-and-access domain that `kernel/permissions.ts` and `kernel/ability.ts` query). It is deliberately routeless: nothing in the boilerplate creates a site or grants a role over HTTP, so it exposes no URLs. It still registers as a module and contributes one personal-data section (roles) that is both exported and erased.
- `src/modules/access/openapi.root.yaml` — An OpenAPI fragment (not a standalone document) that declares what the `access` module adds to the root contract's `AccountView` schema, returned by `GET /account`. It exposes what the caller may do (their abilities). It lives inside the module, so it is removed together with the module.
- `src/modules/access/openapi.yaml` — OpenAPI 3.1.0 contract for the `access` module (version `0.1.0`). It is components-only (`paths: {}`): `access` has no HTTP routes of its own. It defines the authorization-related schemas, one personal-data section and one error code. The `account` module carries these on `GET /account`, the sign-in answers and the refresh answer. The role list is this module's section of the account data export.
- `src/modules/access/repository.ts` — The single data-access layer for the tenant and membership collections. It only shapes Mongoose queries; the module header states that all invariants live in `./services/`.
- `src/modules/access/scripts/bootstrap-access.ts` — A deploy-time setup script (`npm run tool -- access:bootstrap`) that gives a fresh production database its default site (tenant). The write is an upsert keyed on the fixed `DEPLOYMENT_TENANT_ID`, so it is idempotent and safe to run against an already-seeded database. That is why it needs no `NODE_ENV` guard, unlike `scenario:apply`. It runs before `app`, `worker`, `worker-heavy` and `cron` start, as the `setup` service in `compose.production.yaml`.
- `src/modules/access/services/grants.ts` — Defines who may hand out (or take away) which role. A grant is refused if the role name isn't declared in the right scope, if the role is never assignable, or if the granter lacks `assign:Role`. Each rule is enforced in code and throws or returns a refusal. It isn't left as a note in a docblock.
- `src/modules/access/services/index.ts` — Barrel and public entry point for the access service. It combines three internal files into one door: `grants` (who may hand out which role), `memberships` (who holds which role where) and `protection` (protecting staff accounts). It publishes a single `accessService` object for every operation that reads or writes the database. Constants, the error class and the pure grant and ownership checks are exported by name.
- `src/modules/access/services/memberships.ts` — The membership half of the access model: tenants, who holds which role in which place (tenant or platform scope), and the writes that change it. A role lives only in the membership row; the user document holds none. This file wraps the repositories with grant/revoke rules and audit recording.
- `src/modules/access/services/protection.ts` — Implements the "protection of people" rule. An account that holds a staff role can be changed only by a holder of `assign:Role`. This file also builds the refusal (a `403 ROLE_MANAGEMENT_REQUIRED` envelope) and records it in the audit trail when a caller is denied.
- `src/modules/access/services/role-audit.ts` — Single place that defines what a role grant or revoke looks like in the audit trail, so grant, revoke, and refused-attempt writers all produce consistently shaped rows. It wraps `recordAudit` with role-specific fields and the access module's audit action names.
- `src/modules/access/tests/factories.ts` — The test-side entry point into the `access` module's storage, for use by sibling modules' tests. Siblings are blocked by an import boundary from reaching `../model` or `../audit` directly, so this file re-exports what they need and provides a membership seeder.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
