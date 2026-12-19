---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/modules/access/
files: 21
updated: 2026-12-19T06:43:46.383763+00:00
---

# src/modules/access/

## Purpose

The `access` module owns the authorization data model: which tenants (sites) exist and who holds which role where. It is deliberately routeless. It is the domain that the kernel's permission and ability code (`src/kernel/permissions.ts`, `src/kernel/ability.ts`) queries, not the code that does the asking. It also enforces the rules for handing out roles and for protecting staff accounts. The database stores only *who* has a role. What a role grants lives in `shared/rules/authorization-roles.generated.yaml`.

## Key parts

- **Storage** (`model.ts`, `repository.ts`): the `Tenant` and `Membership` Mongoose collections, plus the single data-access layer over them. The repository only shapes queries. Invariants live in `services/`.
- **Services** (`services/`):
  - `grants.ts` decides who may hand out which role. It refuses undeclared roles, roles not assignable in the scope, and granters without `assign:Role`.
  - `memberships.ts` handles tenants and role holdings, in tenant or platform scope. It wraps the repository with grant and revoke rules and audit recording.
  - `protection.ts` makes sure an account holding a staff role can only be changed by a holder of `assign:Role`.
  - `role-audit.ts` gives grant, revoke and refused-attempt audit rows one consistent shape.
  - `index.ts` combines these into the `accessService` object.
- **Domain** (`domain/`): pure rules with no I/O. `protection.ts` is the single place the "may this caller change this account" rule is written. The layer is lint-enforced to be free of Express, Mongoose and every tier.
- **Declarative config**: `authorization.yaml` defines the `assign:Role` permission and its permission set. `authorization-roles.yaml` declares the grants each role holds. It is merged into the generated roles file by `npm run regenerate`. `audit.ts` registers the `access.`-prefixed audit actions for role grants and revocations by type augmentation.
- **API contract** (`openapi.yaml`, `openapi.root.yaml`): `openapi.yaml` is components-only (`paths: {}`) and declares the module's personal-data rules. `openapi.root.yaml` adds the caller's abilities to the root `AccountView` returned by `GET /account`.
- **Manifest and public surface** (`module.ts`, `index.ts`): `module.ts` registers the module, and its one job is to take part in personal-data export and erasure. `index.ts` is the only surface siblings may import. It re-exports services and domain rules, and exposes model document types as types only.
- **Bootstrap** (`scripts/bootstrap-access.ts`): the `access:bootstrap` tool, which upserts the default tenant on the fixed `DEPLOYMENT_TENANT_ID`. It is idempotent and runs before `app` and `cron` start in production setup.
- **Tests** (`tests/`):
  - `tests/factories.ts` is the test-side entry point for sibling modules. It exposes the membership model, the audit action names and a seeding helper.
  - `tests/integration/access.test.ts` covers the storage layer against in-memory Mongo.
  - `tests/unit/` holds the `grantableRoles` table test and the staff-protection tests.

## How it connects

- **`shared/rules/`**: role definitions are generated there. This module contributes its YAML and reads roles from the generated file rather than storing them.
- **`src/kernel/`**: the permission and ability code queries this module's data.
- **`src/modules/users/`** and **`src/modules/account/`**: they consume access only through its public barrel. `domain/index.ts` notes that `users` and the money modules use the pure protection rules without a lookup. The `account` module's `GET /account` response carries the abilities this module's OpenAPI fragment declares.
- **`src/infrastructure/`**: the root OpenAPI contract and the deploy and CLI tooling (`scripts/`, `compose.production.yaml`) are how the contract fragments and the bootstrap script reach the running system.
- Sibling modules' tests use `tests/factories.ts` because an import boundary stops them importing `../model` or `../audit` directly.

## Where to start

- `src/modules/access/index.ts`: the public surface, showing what the rest of the codebase can use.
- `src/modules/access/services/index.ts`: the `accessService` object, which leads into `grants.ts`, `memberships.ts` and `protection.ts`. Read `model.ts` alongside it for the data shape.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_access["src/modules/access/"]
    m_scenarios["scenarios/<br/>36 files"]
    m_scripts["scripts/<br/>93 files"]
    m_shared["shared/<br/>26 files"]
    m_shared_rules["shared/rules/<br/>27 files"]
    m_src["src/<br/>64 files"]
    m_src_infrastructure["src/infrastructure/<br/>94 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_modules_account["src/modules/account/<br/>182 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>36 files"]
    m_src_modules_api_keys["src/modules/api-keys/<br/>34 files"]
    m_src_modules_users["src/modules/users/<br/>72 files"]
    m_src_modules_users_services["src/modules/users/services/<br/>21 files"]
    m_src_modules_access --- m_scenarios
    m_src_modules_access --- m_scripts
    m_src_modules_access --- m_shared
    m_src_modules_access --- m_shared_rules
    m_src_modules_access --- m_src
    m_src_modules_access --- m_src_infrastructure
    m_src_modules_access --- m_src_infrastructure_adapters
    m_src_modules_access --- m_src_infrastructure_http
    m_src_modules_access --- m_src_modules_account
    m_src_modules_access --- m_src_modules_account_services
    m_src_modules_access --- m_src_modules_api_keys
    m_src_modules_access --- m_src_modules_users
    m_src_modules_access --- m_src_modules_users_services
    style m_src_modules_access stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts|scripts/]] · [[target-repo_shared|shared/]] · [[target-repo_shared_rules|shared/rules/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_modules_account|src/modules/account/]] · [[target-repo_src_modules_account_services|src/modules/account/services/]] · [[target-repo_src_modules_api-keys|src/modules/api-keys/]] · [[target-repo_src_modules_users|src/modules/users/]] · [[target-repo_src_modules_users_services|src/modules/users/services/]]

## Files
- `src/modules/access/audit.ts` — Declares the audit actions emitted by the access module. Only role grants and revocations are audited, since they are the events that change what someone may do. The `access.` prefix lets a compliance query find them. Actions are registered by type augmentation, not through a shared enum.
- `src/modules/access/authorization-roles.yaml` — Declares which grants each role (and audience) holds from the `access` module. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` is run. Background is in `docs/understand/authorization-model.md`.
- `src/modules/access/authorization.yaml` — Declares the authorization rules and permission sets for the `access` module's role management. It defines a single permission, `assign:Role`, which protects people (staff accounts) rather than customer data, and bundles it into a permission set.
- `src/modules/access/domain/index.ts` — Barrel file for the Access module's domain layer. It re-exports the pure protection rules so other modules can import them from one place. Its header states that the layer contains only pure rules, enforced by lint to be free of Express, Mongoose and every tier. It also says `users` and the money modules use these rules without a lookup.
- `src/modules/access/domain/protection.ts` — Defines the pure rule for protecting people: whether a caller may change an account. It does no I/O. The lookup that supplies its inputs lives in `src/modules/access/services/protection.ts`. This file is the single place the rule is written.
- `src/modules/access/index.ts` — Public barrel for the Access module. Per its doc comment, it is the only surface a sibling module may import. It re-exports the module's services and pure domain rules, and exposes the model's document types as types only.
- `src/modules/access/model.ts` — Defines the two Mongoose collections that store the authorization model: `Tenant` (the sites) and `Membership` (who holds which role where). The module is deliberately routeless. It is the domain that the kernel's permission, ability and query code ask about, not the asking itself. Role definitions are not stored here. They live in `shared/rules/authorization-roles.generated.yaml`, so the database holds only *who* has a role, never *what* a role grants.
- `src/modules/access/module.ts` — Manifest entry for the `access` module, which owns the tenant and membership collections (the identity-and-access domain that `src/kernel/permissions.ts` and `src/kernel/ability.ts` query). It is deliberately routeless: it exposes no HTTP surface, and other modules consume it only through the `./services` barrel. Its one job in the manifest is to participate in personal-data export and erasure.
- `src/modules/access/openapi.root.yaml` — An OpenAPI fragment (not a standalone document) that declares what the `access` module adds to the root contract's `AccountView` schema, returned by `GET /account`. It exposes what the caller may do (their abilities). It lives inside the module, so it is removed together with the module.
- `src/modules/access/openapi.yaml` — OpenAPI 3.1.0 contract for the `access` module (version `0.1.0`). It is components-only (`paths: {}`): `access` exposes no HTTP routes. Its schemas describe the caller's permissions, and `account` carries them on `GET /account`, the sign-in answers and the refresh answer. The file also declares this module's personal-data rules.
- `src/modules/access/repository.ts` — The single data-access layer for the tenant and membership collections. It only shapes Mongoose queries; the module header states that all invariants live in `./services/`.
- `src/modules/access/scripts/bootstrap-access.ts` — A deploy-time setup script (`npm run tool -- access:bootstrap`) that gives a fresh production database its default site. It upserts a tenant keyed on the fixed `DEPLOYMENT_TENANT_ID`, so re-running it against an already-seeded database changes nothing. It is meant to run before `app`/`cron` start (see `compose.production.yaml`'s `setup` service).
- `src/modules/access/services/grants.ts` — Defines the rules for who may hand out which role. A grant is refused if the role isn't declared (or isn't assignable in the given scope), or if the granter lacks the `assign:Role` permission. Each rule is enforced as a thrown or returned refusal rather than documented as a convention. The file also exposes the same check in several shapes (throwing, non-throwing, audited, list-building) so callers can ask before they commit other state.
- `src/modules/access/services/index.ts` — The barrel file for the access service. It joins three implementation files into one public entry point: `grants` (who may hand out which role), `memberships` (who holds which role where) and `protection` (protection of staff accounts). Every operation that reads or writes the database is exposed through the `accessService` object. Constants, the error class and the pure grant and ownership checks are named exports.
- `src/modules/access/services/memberships.ts` — The membership half of the access model: tenants, who holds which role in which place (tenant or platform scope), and the writes that change it. A role lives only in the membership row; the user document holds none. This file wraps the repositories with grant/revoke rules and audit recording.
- `src/modules/access/services/protection.ts` — Enforces "protection of people": an account that holds a staff role may only be changed by a holder of `assign:Role`. It provides the checks and the refusal envelope services use before modifying another account. The module header also mentions flagging a money step on one's own order in the audit trail, but no code for that is in this file.
- `src/modules/access/services/role-audit.ts` — Single place that defines what a role grant or revoke looks like in the audit trail, so grant, revoke, and refused-attempt writers all produce consistently shaped rows. It wraps `recordAudit` with role-specific fields and the access module's audit action names.
- `src/modules/access/tests/factories.ts` — The test-side entry point into the `access` module's storage, for use by sibling modules' tests. Siblings can't import `../model` or `../audit` directly because of an import boundary, so they get the membership model, the audit action names, and a seeding helper through this file instead.
- `src/modules/access/tests/integration/access.test.ts` — Module-level integration test for the access module's storage layer. It runs against the in-memory Mongo wired by `setupTestDb` and exercises the module's own writers (`services/`, `repository.ts`) and the invariants they enforce: multi-tenant membership, role assignment and revocation rules, and bootstrapping. It complements the cross-cutting authorization-conformance suite, which checks that the two backends decide the same way. This file checks that the data those decisions read from can be written, edited and refused correctly.
- `src/modules/access/tests/unit/grantable-roles.test.ts` — Unit tests for `grantableRoles`, which lists the tenant roles a caller may hand out. The tests check that the list follows the same rule `validateGrant` uses on the write path. The expectations are laid out as a table, so a role change in `shared/rules/authorization-roles.generated.yaml` that alters who may grant what appears as a row to review.
- `src/modules/access/tests/unit/protection.test.ts` — Unit tests for staff-account protection in the access module. They cover how `holdsStaffRole` reads a role off an account's memberships, and how `canChangeAccount` and `roleProtectedRefusal` let only a holder of `assign:Role` change a staff account. Membership rows are an in-memory table, so each case is pure. The same rule is tested end to end, with real routes and a real database, in the integration users suite.

---
[[target-repo_INDEX|← target-repo index]]
