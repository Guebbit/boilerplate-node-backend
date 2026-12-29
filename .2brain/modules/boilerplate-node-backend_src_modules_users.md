---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/users/
files: 38
updated: 2026-12-29T06:52:12.947202+00:00
---

# src/modules/users/

## Purpose

The `users` module owns the user account record and everything admin-facing about it: search, read, create, update, soft and hard delete, restore, activate/deactivate, and role assignment. It also holds the pieces that other modules rely on for accounts, including password hashing, the "may this account authenticate?" rule, and the two-factor write model. It declares its own contracts (OpenAPI, AsyncAPI), authorization rules, audit actions, analytics events, metrics and alerts.

## Key parts

- **Manifest and public surface**
  - `module.ts` registers routes, locales, public events, the event subscription, personal-data export sections, the re-encryption job and the config with the kernel.
  - `index.ts` is the only surface sibling modules may import. It keeps the repository and the model's runtime internal.
- **Data and persistence**
  - `model.ts` holds the Mongoose schema and record types. It is one file on purpose, so the password-hash hook stays next to the `select: false` setting.
  - `repository.ts` provides `userRepository`: standard CRUD plus the credential, token, email-change, OAuth, 2FA and inactivity/unverified-account operations that `account` needs.
  - `two-factor-write.ts` models a 2FA change as a diff and turns it into one atomic `updateOne`, replacing `save()`. This avoids stale TOTP steps being written back and version conflicts between concurrent requests.
- **Security primitives**
  - `password-hash.ts` implements argon2id on `node:crypto` (PHC-string format, constant-time compare).
  - `rules.yaml` and `rules.schema.ts` hold the argon2id cost parameters. `npm run regenerate` writes a generated TypeScript file from them, and the PHP twin copies the same values.
  - `authenticatable.ts` gives one rule as both a Mongo filter and a predicate, so lookups and loaded-document checks agree on banned or soft-deleted accounts.
  - `config.ts` defines the PII encryption key and the privacy-notice link.
- **HTTP layer**
  - `routes.ts` is the admin-only `/users` router.
  - `role-routes.ts` is a separate router for assign-role and revoke-role. It uses `isAuth`, so API keys and personal tokens get a 401.
  - `controllers/` holds thin controllers for list/search, get, create, update, delete, restore, activation and roles. `userService` owns the status-code rules and audit rows.
  - `presenter.ts` is the single mapping from a stored account to the `Account`, `User` or `UserListItem` contract.
- **Contracts and declarations**
  - `openapi.yaml` is the HTTP contract.
  - `asyncapi.domain-events.yaml` and `asyncapi.webhooks.yaml` are AsyncAPI fragments. The webhooks one declares `user.erased` and `user.updated`, which carry ids only.
  - `events.ts`, `audit.ts` and `analytics.ts` declare event names, audit actions and analytics events. The last two register themselves into app-wide types.
  - `authorization.yaml`, `authorization-roles.yaml` and `frontend-links.yaml` declare permissions, role grants and staff-screen link templates.
- **Observability**
  - `metrics.ts` defines a counter that backs the `UserPhoneUnreadable` alert in `alerts.yaml`. `alerts.test.yaml` holds the unit tests for those rules.
- **Erasure and friends**
  - `erasure-registry.ts` holds the personal-data eraser and minimiser lists. They are supplied once at boot by the app tier, because `users` cannot import `src/modules/*`.
  - `friends/account.ts` exports `accountUserService`, the one door through which `account` reaches User-document operations.
- **Test support**
  - `factories.ts`, `tests/factories.ts` and `tests/spec-world.ts` provide fixtures, database-backed factories, and the second stored account used by the sweeps.

## How it connects

- **`account`**: `friends/account.ts` (`accountUserService`) gathers the User operations `account` needs (authenticate, register, verify, 2FA, change, erase). `account` controllers use `accountUserService.toAccount` instead of importing `./model`. `account` has its own audit and analytics vocabulary for self-service actions, while `users` covers the admin side.
- **`users/services/`**: the services (including `userService`) sit in a subdirectory that is not listed in the files above. Controllers delegate to them, and `index.ts` re-exports them.
- **`webhooks`**: `asyncapi.webhooks.yaml` refs the subscriber server and `WebhookHeaders` schema declared by `webhooks/asyncapi.yaml`. The bundler merges it only while the module exists.
- **`api-keys` and `personal-tokens`**: the main users router accepts credentials (`isAuthOrCredential`), but the role routes reject them.
- **`access`**: the permission and role YAMLs feed the shared generated authorization-roles file. The dependency graph links `access` and `users`, but the files here don't show the nature of that link.
- **`kernel` and `infrastructure`**: the manifest registers with the kernel, and event names are checked against its `DomainEventName` type. Metrics go on the shared `metricsRegistry`, and persistence, HTTP and observability come from the infrastructure tier.
- **Other modules, via `personalData.erase`**: a hard delete runs every module's erase hook in one transaction. This keeps their dependencies on `users` one-way.

## Where to start

- `module.ts`: shows what the module registers and owns.
- `index.ts`: shows what the rest of the codebase may use.
- `model.ts` is the next stop for the data shape.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_users["src/modules/users/"]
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
    m_src_modules_personal_tokens["src/modules/personal-tokens/<br/>24 files"]
    m_src_modules_users --- m_src_infrastructure
    m_src_modules_users --- m_src_infrastructure_adapters
    m_src_modules_users --- m_src_infrastructure_config
    m_src_modules_users --- m_src_infrastructure_http
    m_src_modules_users --- m_src_infrastructure_observability
    m_src_modules_users --- m_src_infrastructure_persistence
    m_src_modules_users --- m_src_kernel
    m_src_modules_users --- m_src_modules
    m_src_modules_users --- m_src_modules_access
    m_src_modules_users --- m_src_modules_account
    m_src_modules_users --- m_src_modules_account_controllers
    m_src_modules_users --- m_src_modules_account_services
    m_src_modules_users --- m_src_modules_account_session
    m_src_modules_users --- m_src_modules_api_keys
    m_src_modules_users --- m_src_modules_personal_tokens
    style m_src_modules_users stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules|src/modules/]] · [[boilerplate-node-backend_src_modules_access|src/modules/access/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_account_controllers|src/modules/account/controllers/]] · [[boilerplate-node-backend_src_modules_account_services|src/modules/account/services/]] · [[boilerplate-node-backend_src_modules_account_session|src/modules/account/session/]] · [[boilerplate-node-backend_src_modules_api-keys|src/modules/api-keys/]] · … and 3 more

## Files
- `src/modules/users/alerts.test.yaml` — Promtool-style unit test cases for the alert rules in `src/modules/users/alerts.yaml`. The header says `npm run regenerate` joins this file into `docker/observability/prometheus.alert-rules.test.yaml`. The file holds cases only. `rule_files` and the evaluation interval belong to that root file.
- `src/modules/users/alerts.yaml` — Defines the Prometheus alert rules owned by the users module. `npm run regenerate` joins this file into a root alert-rules file as a group. It holds rules only. The header and any other groups belong to the root file.
- `src/modules/users/analytics.ts` — Declares the analytics event names the users module emits for the admin-facing side of account creation and lifecycle. It is distinct from the `account` module's self-signup `USER_SIGNED_UP`. Both are sent as the acting admin, never as the subject, because an event about another person belongs to the actor. It also registers these names into the analytics port's app-wide event-name union.
- `src/modules/users/asyncapi.domain-events.yaml` — An AsyncAPI fragment (not a full document) declaring the domain events the `users` module emits. Per its header comment, it is merged into the `domain-events` section in `shared/contracts/asyncapi.domain-events.yaml` and is backend-only. It defines the channels, send operations, message wrappers and payload schemas for each event.
- `src/modules/users/asyncapi.webhooks.yaml` — AsyncAPI fragment declaring the users module's webhook events, `user.erased` and `user.updated`. It is not a standalone document. It refs `#/servers/subscriberEndpoint` and `#/components/schemas/WebhookHeaders`, which `webhooks/asyncapi.yaml` declares. The bundler (`scripts/contracts/asyncapi-section-fragments.ts`) merges it into the `webhooks` section only while that module exists. Every event uses the Standard Webhooks envelope `{ type, timestamp, data }` and carries ids only, so recipients fetch person data through the API (GDPR Art. 19).
- `src/modules/users/audit.ts` — Declares the audit action vocabulary owned by the `users` module and registers it into the app-wide `AuditActionMap` type through module augmentation. Each module declares its own actions this way rather than sharing a central enum (see `modules/account/audit.ts`). Most actions are `admin.`-prefixed because they cover admin-facing writes to the user record. What a person does to their own account belongs to the `account` module's vocabulary.
- `src/modules/users/authenticatable.ts` — Defines, in one place, the rule for "may this account authenticate?" It provides both a Mongo filter (for lookups) and an equivalent predicate (for documents already loaded). The two give the same answer for every account state, so a path that queries and a path that checks cannot disagree about banned or soft-deleted accounts.
- `src/modules/users/authorization-roles.yaml` — Declares which permissions each role holds from the users module. Its entries are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. Background is in `docs/understand/authorization-model.md`.
- `src/modules/users/authorization.yaml` — Declares the authorization rules (permission keys) and rule sets for the `users` module. Each rule is an `action:subject` pair with a module, a scope, and a description. Sets bundle rules into named, grantable units.
- `src/modules/users/config.ts` — Defines the `users` module's configuration: the key its personal (PII) fields are encrypted under, and the privacy-notice link that other modules' mails carry into the paired frontend. The requirement that the encryption key be set lives here rather than in the security adapter, so removing the module removes the requirement.
- `src/modules/users/controllers/delete-users.ts` — Defines the controller for `DELETE /users/:id` and its `/hard` form. It is an admin-only soft or hard delete of a user, selected by path id. The file only configures a shared delete-controller factory for the `user` entity.
- `src/modules/users/controllers/get-user.ts` — Controller for `GET /users/:id`. It returns a single user by path id and is admin only. It builds the controller from the shared item-controller factory. It also records a staff-read audit entry whenever a user is found.
- `src/modules/users/controllers/get-users.ts` — Controller for `GET /users` and `POST /users/search`, the admin listing and search of users. Parameters come from the query string or the request body. It builds a search controller that runs the user search and converts the results into list rows for the admin table.
- `src/modules/users/controllers/post-user-activation.ts` — Express controllers for `POST /users/:id/activate` and `POST /users/:id/deactivate`, which let staff switch an account on or off. The controllers are thin. `userService` owns the 404, the 403 for a staff account, the 409 for a repeat, and the audit row.
- `src/modules/users/controllers/post-user-restore.ts` — Controller for `POST /users/:id/restore`, which lets an admin undo a soft delete of a user. It configures a shared restore-controller factory with user-specific behavior instead of implementing the HTTP handling itself.
- `src/modules/users/controllers/post-user-role.ts` — Express controllers for `POST /users/:id/assign-role` and `POST /users/:id/revoke-role`. The controllers validate input, hand off to `userService`, and write the response. Per the module doc, `userService` owns the 404, 403, 422 (a role name nobody can be given), 409 (repeat) and the audit row.
- `src/modules/users/controllers/post-user.ts` — Express controller for `POST /users` (staff create). It validates the request body against a strict contract schema, creates the user through the user service (optionally with an uploaded image), and answers with the created `User` contract. The update half lives in `update-user.ts`.
- `src/modules/users/controllers/update-user.ts` — Defines the HTTP controllers for `PUT /users/:id` (replace) and `PATCH /users/:id` (merge). Both are produced by the shared `createUpdateController` factory and sit on top of `userService.updateById`. Activation changes (`active`) are deliberately excluded and are handled by `POST /users/:id/activate` and `/deactivate`.
- `src/modules/users/erasure-registry.ts` — Holds the `personalData.erase` registry as the `users` module sees it: two module-level lists, one of personal-data erasers and one of minimisers. Both are supplied once at boot and never assembled here. `users` cannot import `src/modules/*` to collect other modules' manifest entries, so the app tier builds the lists and hands them in.
- `src/modules/users/events.ts` — Central declaration of the domain event names the users module emits. Each name is exported as a string constant and checked against the kernel's `DomainEventName` type, so a name that isn't a registered event fails to compile. The events themselves are defined in `./asyncapi.domain-events.yaml`.
- `src/modules/users/factories.ts` — Builds user fixtures for the seed accounts in `scenarios/users.ts` and for any test that needs a person. It deliberately sets no schema defaults (`locale`, `active` and `verifiedAt` are filled by `./model`), so a seeded row shows what the schema really does. The password stays plaintext in the fixture, because `userSchema`'s pre-save hook hashes it on the way into Mongo.
- `src/modules/users/friends/account.ts` — Defines the "friend" door through which the `account` module reaches the `users` module. It exports one object, `accountUserService`, that gathers every User-document operation `account` needs: authenticate, register, verify, 2FA, change and erase. The functions it wraps do no checks of their own and trust what `account` has already verified.
- `src/modules/users/frontend-links.yaml` — Declares frontend link templates for the users module. It defines where in the frontend a user's staff screen lives, so other features (to-dos, tickets, mails) can link staff to a person.
- `src/modules/users/index.ts` — Public barrel for the `users` module and the only surface a sibling module may import. It re-exports the module's services, events, and model types, and keeps the repository and the model's runtime internal.
- `src/modules/users/metrics.ts` — Defines the users module's domain Prometheus counter and registers it on the shared `metricsRegistry`. It exists to back the `UserPhoneUnreadable` alert (defined in `./alerts.yaml`). Background is in `docs/modules/users.md#a-phone-that-cannot-be-read`.
- `src/modules/users/model.ts` — Defines the Mongoose schema and TypeScript record types for the user account. It is deliberately kept as one file. Splitting it would separate the password-hash hook from the `select: false` setting that keeps the hash out of reads (per the module doc comment).
- `src/modules/users/module.ts` — Manifest entry for the `users` module. It owns the user record (admin-facing search, read, write, soft delete) and registers the module's routes, locales, public events, event subscription, personal-data export sections, re-encryption job and config with the kernel. Hard-deleting an account runs every module's `personalData.erase` hook in one transaction, which keeps those modules' dependencies on `users` one-way.
- `src/modules/users/openapi.yaml` — OpenAPI 3.1.0 contract (v0.1.0) for the `users` module. It defines the module's HTTP operations, request/response schemas, error codes, and its contribution to the account data export. Shared building blocks (parameters, responses, headers, `User`, `Email`, `DeletedFilter`) are referenced from `shared/contracts/openapi.root.yaml`.
- `src/modules/users/password-hash.ts` — Password hashing for the users module, built on argon2id from `node:crypto` (Node 24.7+). Node provides only the primitive. This file adds the salt, the PHC-string storage format and a constant-time comparison. It needs no extra hashing dependency and has no 72-byte input limit.
- `src/modules/users/presenter.ts` — Single place where a stored account (`UserWire`) is turned into the `Account`, `User`, or `UserListItem` API contract. It is pure mapping: lookups and the rules that produce `actions` live in `./services`. Controllers in `account` reach it via `accountUserService.toAccount` rather than importing `./model` directly (the persistence wall).
- `src/modules/users/repository.ts` — The persistence layer for the user collection. It exposes `userRepository`, which combines the standard CRUD from the repository factory with the credential, token, email-change, OAuth, 2FA and inactivity/unverified-account operations that the `account` module needs.
- `src/modules/users/role-routes.ts` — Defines the Express router for the "role door": `POST /users/:id/assign-role` and `POST /users/:id/revoke-role`. These are the only way an existing account gains or loses a staff role. The router is separate from the main users router because these routes use `isAuth` (not `isAuthOrCredential`), so API keys and personal tokens are rejected with a 401.
- `src/modules/users/routes.ts` — Defines the admin-only `/users` Express router: search, list, item read, create, replace/patch, soft and hard delete, restore, and activate/deactivate. It wires each route to its permission check, upload/rate-limit middleware, cache headers and controller.
- `src/modules/users/rules.schema.ts` — Defines the schema of the `rules.yaml` file for the users module, and the spec for what `npm run regenerate` writes from it. Here, the rules data is the argon2id cost used for every new password hash. Per the module doc, the numbers and lists in these rules are data that the PHP twin copies.
- `src/modules/users/rules.yaml` — Holds the argon2id cost parameters used when hashing new user passwords. It is plain data so that the PHP twin can copy the same values. It is not read at boot. `npm run regenerate` writes a generated TypeScript file from it.
- `src/modules/users/tests/factories.ts` — Test-database user factories for the users module. This file persists what the single plain-payload `makeUser` (in `../factories`) returns. It also supplies the password fixtures and helpers that put accounts into states tests need, such as an open undo window or an erased account. Fields that have schema defaults are left unset, so `createUser()` exercises the real defaults.
- `src/modules/users/tests/spec-world.ts` — Declares what the `users` module contributes to the shared "spec world" used by the sweeps. It supplies a second stored account for `{userId}`-style path segments, distinct from the owner account the sweep runs as.
- `src/modules/users/two-factor-write.ts` — Models one account's two-factor-auth write as plain data: a diff of what a request changed on its loaded user document, plus the helpers to turn that diff into a single atomic `updateOne` (an aggregation-pipeline update). It exists to replace `save()`, which `$set`s the whole `twoFactorMethods` array as loaded. That caused stale TOTP steps to be written back (RFC 6238 §5.2 replay) and made concurrent requests touching different methods fail each other with version errors.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
