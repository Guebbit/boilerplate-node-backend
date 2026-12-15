---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/modules/access/
files: 21
updated: 2026-12-14T14:23:55.841664+00:00
---

# src/modules/access/

## Purpose

The `access` module owns the authorization data model: which tenants (sites) exist and which users hold which role in which scope. It is deliberately routeless. It is the domain that the kernel's permission and ability code (`src/kernel/permissions.ts`, `src/kernel/ability.ts`) queries, not the asking itself. The database stores only *who* holds a role. What a role grants lives in `shared/rules/authorization-roles.generated.yaml`.

## Key parts

- **Storage** (`model.ts`, `repository.ts`): Mongoose `Tenant` and `Membership` collections, plus the single data-access layer that only shapes queries. Invariants are enforced in `services/`, not here.
- **Services** (`services/`):
  - `grants.ts` holds the rules for who may hand out or take away which role. A grant is refused if the role is undeclared or the granter lacks `assign:Role`.
  - `memberships.ts` handles tenants and role holders, and wraps the repositories with grant/revoke rules and audit recording.
  - `protection.ts` implements protection of staff accounts. Only a holder of `assign:Role` may change one, and refusals return a 403 and are audited.
  - `role-audit.ts` shapes role grant/revoke/refusal audit rows consistently.
  - `index.ts` is the single door, exposing everything as `accessService` plus a few named exports.
- **Domain** (`domain/`): pure rules with no I/O, kept free of Express and Mongoose by lint. `protection.ts` is the one place the "may this caller change this account" rule is written. Other modules can use it without a lookup.
- **Declarations** (YAML and `audit.ts`):
  - `authorization.yaml` defines the `assign:Role` permission and its permission set.
  - `authorization-roles.yaml` lists what each role and audience holds. It is merged into the generated shared rules by `npm run regenerate`.
  - `audit.ts` registers the `access.`-prefixed grant and revoke audit actions by type augmentation.
- **Contracts** (`openapi.yaml`, `openapi.root.yaml`): `openapi.yaml` is components-only (no paths) and describes the caller's permissions and the module's personal-data rules. `openapi.root.yaml` adds abilities to the root `AccountView` schema returned by `GET /account`.
- **Wiring** (`module.ts`, `index.ts`): `module.ts` is the manifest entry, and its one job is to take part in personal-data export and erasure. `index.ts` is the only surface sibling modules may import. It exports services, pure domain rules, and model document types as types only.
- **Deploy script** (`scripts/bootstrap-access.ts`): `npm run tool -- access:bootstrap` idempotently upserts the default tenant. It runs in the production `setup` step before `app`/`cron` start.
- **Tests** (`tests/`): integration tests of the storage layer and its invariants, and unit tests for `grantableRoles` and protection. `tests/factories.ts` gives sibling modules' tests access to the membership model, audit action names and a seeding helper, because the import boundary blocks direct imports.

## How it connects

- **`shared/rules/`**: role definitions come from the generated `authorization-roles.generated.yaml`, which this module's YAML contributes to. The grant rules and the `grantableRoles` tests read from it.
- **`src/kernel/`**: the kernel's permission and ability code queries this module's data. The module's docs and comments name `src/kernel/permissions.ts` and `src/kernel/ability.ts`.
- **`src/modules/users/` and the money modules**: they reuse the pure protection rules from `domain/` without a lookup. The `users` integration suite covers the same rule end to end.
- **`src/modules/account/`**: the module extends the `AccountView` schema returned by `GET /account`, and the sign-in and refresh answers carry the same permissions.
- **`src/modules/audit-logs/`**: grants, revocations and refused attempts are recorded through `recordAudit` with `access.`-prefixed actions, so compliance queries can find them.
- **`src/infrastructure/`** and **`scripts/`**: the module's code runs on the shared infrastructure (HTTP, adapters). The bootstrap script is run through the project's tool runner.

## Where to start

- `index.ts`: shows exactly what the module exposes to siblings.
- `services/index.ts`, then `services/grants.ts` and `services/memberships.ts`: the grant and revoke rules and the single `accessService` door.
- `model.ts`: for the data shape, if you need to see how roles are stored.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_access["src/modules/access/"]
    m_scenarios["scenarios/<br/>36 files"]
    m_scripts["scripts/<br/>88 files"]
    m_shared["shared/<br/>26 files"]
    m_shared_rules["shared/rules/<br/>27 files"]
    m_src["src/<br/>64 files"]
    m_src_infrastructure["src/infrastructure/<br/>94 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_modules_account["src/modules/account/<br/>182 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>36 files"]
    m_src_modules_api_keys["src/modules/api-keys/<br/>34 files"]
    m_src_modules_audit_logs["src/modules/audit-logs/<br/>23 files"]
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
    m_src_modules_access --- m_src_modules_audit_logs
    m_src_modules_access --- m_src_modules_users
    m_src_modules_access --- m_src_modules_users_services
    style m_src_modules_access stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts|scripts/]] · [[target-repo_shared|shared/]] · [[target-repo_shared_rules|shared/rules/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_modules_account|src/modules/account/]] · [[target-repo_src_modules_account_services|src/modules/account/services/]] · [[target-repo_src_modules_api-keys|src/modules/api-keys/]] · [[target-repo_src_modules_audit-logs|src/modules/audit-logs/]] · [[target-repo_src_modules_users|src/modules/users/]] · [[target-repo_src_modules_users_services|src/modules/users/services/]]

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
- `src/modules/access/services/grants.ts` — Defines the rules for who may hand out (or take away) which role in the `access` module. Every rule is enforced as a refusal that throws or is returned, not left as documentation. A grant is refused when the role is not declared, or when the granter lacks `assign:Role`.
- `src/modules/access/services/index.ts` — The public entry point ("one door") of the access service. It brings together three internal service files, `grants` (who may hand out which role), `memberships` (who holds which role where) and `protection` (protection of staff accounts). It also holds `role-audit`, which supplies the audit helpers. All of this is published as a single `accessService` object plus a few named exports. Its header comment points to `docs/understand/authorization.md#where-it-lives`.
- `src/modules/access/services/memberships.ts` — The membership half of the access model: tenants, who holds which role in which place (tenant or platform scope), and the writes that change it. A role lives only in the membership row; the user document holds none. This file wraps the repositories with grant/revoke rules and audit recording.
- `src/modules/access/services/protection.ts` — Implements "the protection of people": an account that holds a staff role may only be changed by a holder of `assign:Role`. It provides the check, the 403 envelope returned on refusal, and an audit record of blocked attempts. Money steps on one's own order are mentioned in the module doc as flagged in the audit trail, but no such code is in this file.
- `src/modules/access/services/role-audit.ts` — Single place that defines what a role grant or revoke looks like in the audit trail, so grant, revoke, and refused-attempt writers all produce consistently shaped rows. It wraps `recordAudit` with role-specific fields and the access module's audit action names.
- `src/modules/access/tests/factories.ts` — The test-side entry point into the `access` module's storage, for use by sibling modules' tests. Siblings can't import `../model` or `../audit` directly because of an import boundary, so they get the membership model, the audit action names, and a seeding helper through this file instead.
- `src/modules/access/tests/integration/access.test.ts` — Module-level integration test for the access module's storage layer. It runs against the in-memory Mongo wired by `setupTestDb` and exercises the module's own writers (`services/`, `repository.ts`) and the invariants they enforce: multi-tenant membership, role assignment and revocation rules, and bootstrapping. It complements the cross-cutting authorization-conformance suite, which checks that the two backends decide the same way. This file checks that the data those decisions read from can be written, edited and refused correctly.
- `src/modules/access/tests/unit/grantable-roles.test.ts` — Unit tests for `grantableRoles`, which lists the tenant roles a caller may hand out. The tests check that the list follows the same rule `validateGrant` uses on the write path. The expectations are laid out as a table, so a role change in `shared/rules/authorization-roles.generated.yaml` that alters who may grant what appears as a row to review.
- `src/modules/access/tests/unit/protection.test.ts` — Unit tests for the protection of staff accounts: which accounts count as holding a staff role, and who may change them. The rule is that only a caller holding `assign:Role` may change a staff account. Membership rows are a mocked table, so each case is pure. The same rule is covered end to end, through real routes and a real database, by the integration users suite.

---
[[target-repo_INDEX|← target-repo index]]
