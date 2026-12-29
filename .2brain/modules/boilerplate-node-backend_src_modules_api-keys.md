---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/api-keys/
files: 24
updated: 2026-12-29T06:51:00.371401+00:00
---

# src/modules/api-keys/

## Purpose

The `api-keys` module manages machine-to-machine credentials. Humans mint, list, read and revoke API keys (`sk_<prefix>_<secret>`) through an admin HTTP surface. The module also installs a `CredentialResolver` so a presented `sk_...` bearer token authenticates a request the way a JWT does. It owns the `apikeys` collection outright. Only a sha256 hash is stored, never the secret.

## Key parts

- **Manifest and public surface**
  - `module.ts` is the manifest entry. It registers the credential resolver from `onRegistered` and subscribes to `users` events.
  - `index.ts` is the only barrel sibling modules may import from. It exports services, email helpers and model types. Credential minting and verification is deliberately left out.
- **HTTP layer**
  - `routes.ts` defines the `/api-keys` router. Each route is guarded by an `<action>:ApiKey` permission and requires a human session.
  - `controllers/` holds the list, get, mint (`201` with `Location`) and revoke handlers. Revoke is hand-written rather than built with `createDeleteController`.
  - `openapi.yaml` is the API contract. It includes the bearer scheme and the module's section of the account data export.
  - `presenter.ts` is the single mapping from a stored key to the wire `ApiKey` shape.
- **Services** (`services/`)
  - `api-keys.ts` handles tenant-scoped list, get, mint and revoke, plus what account erasure does to an owner's keys.
  - `resolver.ts` turns a bearer token into a `Caller`. The key acts as itself, with the permissions it was created with. Only a banned owner suspends it.
  - `actions.ts` computes which actions (currently `revoke`) a caller may take on a key.
  - `owner-changes.ts` handles `users` events. Keys outlive their owner and keep working, and managers get a "replace" notice.
  - `notices.ts` sends those notices, and revocation notices, as fire-and-forget emails.
  - `index.ts` combines the CRUD and resolver functions into `apiKeysService`.
- **Credentials and data**
  - `credentials.ts` wraps the generic opaque-credential primitives: mint, parse and verify. Hashing is sha256 because keys are high-entropy (`randomBytes(32)`).
  - `model.ts` is the Mongoose model for `apikeys`.
  - `repository.ts` wraps `createRepository` and adds the resolve lookup. That lookup filters revoked and expired rows in the query itself.
- **Authorization**
  - `authorization.yaml` declares the `ApiKey` permission rules and sets.
  - `authorization-roles.yaml` declares which grants the module gives each role. It is merged into `shared/rules/authorization-roles.generated.yaml` by `npm run regenerate`.
- **Audit and email**
  - `audit.ts` adds the module's audit actions (minting and revoking) to the app-wide action type by declaration merging.
  - `emails.ts` builds translated `EmailContent`, following the same rule as `@modules/account/emails`.
- **Alerting**
  - `alerts.yaml` holds the module's Prometheus alert rules.
  - `alerts.test.yaml` holds their promtool-style test cases.
  - Both are joined into root-level files by `npm run regenerate`.

## How it connects

- **`src/kernel/`**: `resolver.ts` implements the `CredentialResolver` that `module.ts` installs into `kernel/authentication.ts`.
- **`src/modules/users/`**: `module.ts` subscribes to `users` events. `owner-changes.ts` handles them from the outbox, so a duplicate delivery sends a duplicate mail.
- **`src/modules/account/`**: `audit.ts` follows `account/audit.ts` for the declaration-merging approach. `emails.ts` follows the `@modules/account/emails` rule. `credentials.ts` follows the `hashToken` precedent used by `account/services/tokens.ts`. The module also contributes a section to the account data export.
- **`src/infrastructure/`**: the repository builds on the shared `createRepository` factory, and the model sits on the persistence layer. The email and alert files tie into the adapters and observability.
- **Authorization**: the YAML grants feed the generated role rules in `shared/`. The `access` module is in the dependency graph, but the evidence here doesn't say how the two interact.
- **`notes/` and `personal-tokens/`**: they appear in the dependency graph, but nothing in these files shows how they relate.

## Where to start

- `module.ts`: it shows how the module is wired in (resolver registration and event subscriptions).
- `services/api-keys.ts`, then `services/resolver.ts`: these hold the core lifecycle and the bearer-token authentication path.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_api_keys["src/modules/api-keys/"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_access["src/modules/access/<br/>18 files"]
    m_src_modules_account["src/modules/account/<br/>70 files"]
    m_src_modules_account_session["src/modules/account/session/<br/>20 files"]
    m_src_modules_notes["src/modules/notes/<br/>42 files"]
    m_src_modules_personal_tokens["src/modules/personal-tokens/<br/>24 files"]
    m_src_modules_users["src/modules/users/<br/>38 files"]
    m_src_modules_users_services["src/modules/users/services/<br/>22 files"]
    m_src_modules_api_keys --- m_src_infrastructure
    m_src_modules_api_keys --- m_src_infrastructure_adapters
    m_src_modules_api_keys --- m_src_infrastructure_config
    m_src_modules_api_keys --- m_src_infrastructure_http
    m_src_modules_api_keys --- m_src_infrastructure_observability
    m_src_modules_api_keys --- m_src_infrastructure_persistence
    m_src_modules_api_keys --- m_src_kernel
    m_src_modules_api_keys --- m_src_modules_access
    m_src_modules_api_keys --- m_src_modules_account
    m_src_modules_api_keys --- m_src_modules_account_session
    m_src_modules_api_keys --- m_src_modules_notes
    m_src_modules_api_keys --- m_src_modules_personal_tokens
    m_src_modules_api_keys --- m_src_modules_users
    m_src_modules_api_keys --- m_src_modules_users_services
    style m_src_modules_api_keys stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_access|src/modules/access/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_account_session|src/modules/account/session/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]] · [[boilerplate-node-backend_src_modules_personal-tokens|src/modules/personal-tokens/]] · [[boilerplate-node-backend_src_modules_users|src/modules/users/]] · [[boilerplate-node-backend_src_modules_users_services|src/modules/users/services/]]

## Files
- `src/modules/api-keys/alerts.test.yaml` — Promtool-style unit test cases for the alert rules defined in `src/modules/api-keys/alerts.yaml`. The header says the cases are joined into a root test file by `npm run regenerate`. This file holds test cases only. `rule_files` and the evaluation interval belong to the root file.
- `src/modules/api-keys/alerts.yaml` — Defines the Prometheus alert rules owned by the api-keys module. Per the file's header comment, `npm run regenerate` joins these groups into a root-level combined alert-rules file. The file holds rules only. The header and any other groups belong to the root file.
- `src/modules/api-keys/audit.ts` — Declares the audit actions the API-keys module emits and registers them into the app-wide audit action type. Minting and revoking a credential are writes that data-protection or incident questions are likely to ask about later, so both are audited. The action vocabulary is added by declaration merging (augmentation) rather than a central list; the file points to `src/modules/account/audit.ts` for the reasoning.
- `src/modules/api-keys/authorization-roles.yaml` — Declares which authorization grants the `api-keys` module contributes to each role. Per the file's header, its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The header points to `docs/understand/authorization-model.md` for background on the model.
- `src/modules/api-keys/authorization.yaml` — Declares the authorization rules and rule sets for the `api-keys` module. Each rule is a permission, defined as an action on the `ApiKey` subject. The sets bundle those rules into named groups for display and management of machine-to-machine credentials.
- `src/modules/api-keys/controllers/delete-api-key.ts` — Express controller for `DELETE /api-keys/:id`. It revokes an API key (a credential). It is hand-written rather than built with `createDeleteController`, because that factory targets the soft/hard delete triplet, and a revoke is a state change with no hard-delete counterpart.
- `src/modules/api-keys/controllers/get-api-key.ts` — Express controller for `GET /api-keys/:id`. It returns a single API key (credential) belonging to the calling tenant, never including its secret. A malformed id, an unknown id, and another tenant's id all produce the same 404 response.
- `src/modules/api-keys/controllers/get-api-keys.ts` — Controller for `GET /api-keys`. It lists the calling tenant's API keys (newest first unless `sort` says otherwise) and never returns a secret. The file only declares the query-parameter schema and delegates the work to the API keys service.
- `src/modules/api-keys/controllers/post-api-key.ts` — Express controller for `POST /api-keys`. It validates the request body, asks the API keys service to mint a credential, and returns a `201 Created` response with a `Location` path to the new key.
- `src/modules/api-keys/credentials.ts` — Thin API-key-specific wrapper around the generic opaque-credential primitives. It covers the one-way hashing half of a credential's lifecycle: minting a key, parsing a presented token, and verifying it against a stored hash. Storage is sha256, not encryption. Keys are high-entropy (`randomBytes(32)`), so slow hashes like bcrypt or argon2 would add per-request latency without adding security. The file follows the precedent set by `hashToken`, which `account/services/tokens.ts` already uses.
- `src/modules/api-keys/emails.ts` — Builds the content of every email the api-keys module sends. Each function takes a locale plus a few values and returns finished, translated text as an `EmailContent` (template name, subject and data). The templates only interpolate this text and do no translating of their own. It follows the same rule as `@modules/account/emails`.
- `src/modules/api-keys/index.ts` — Public barrel for the api-keys module. It is the only surface sibling modules may import from. It re-exports the module's services, email helpers, and model types. Per its header comment, credential minting and verification stays internal to the module and is deliberately not exported here.
- `src/modules/api-keys/model.ts` — Defines the Mongoose model for the `apikeys` collection, which this module owns. Each document is one minted machine-to-machine credential. The secret is never stored. Only `hash`, a sha256 digest (see `./credentials`), is kept, so a database leak alone can't forge a credential.
- `src/modules/api-keys/module.ts` — Manifest entry for the `api-keys` module, which handles machine-to-machine credentials: minting, listing, and revoking keys, plus a `CredentialResolver` that lets an `sk_...` bearer token authenticate a request the way a JWT does. The module owns the `apikeys` collection outright, and no other module reads or writes it.
- `src/modules/api-keys/openapi.yaml` — OpenAPI 3.1 contract for the `api-keys` module, which manages machine-to-machine credentials (`sk_<prefix>_<secret>`). It defines the list, mint, get and revoke operations, the module's schemas, the bearer security scheme for these credentials, and the module's section of the account data export. All operations are tagged `ApiKeys` (family `Core`).
- `src/modules/api-keys/presenter.ts` — Converts a stored API-key credential into the wire shape declared in `openapi.yaml` (the contract's `ApiKey` type). It is the single place this mapping happens. The plaintext `secret` is not part of it: `mint()` layers the secret on top of this shape, because secrets are minted and never stored.
- `src/modules/api-keys/repository.ts` — Data-access layer for the `apikeys` collection. It wraps the shared `createRepository` factory with the API-key model, then adds the queries the generic CRUD has no shape for. The most important is the credential-resolve lookup, which filters revoked and expired rows in the query itself, so a dead key fails lookup the same way a never-minted one does.
- `src/modules/api-keys/routes.ts` — Defines the Express router for the `/api-keys` admin surface. It exposes list, read, mint and revoke operations for API keys, each guarded by an `<action>:ApiKey` permission rule. All routes require a human session. The credentials this module mints are meant to be presented to other routes, never to these.
- `src/modules/api-keys/services/actions.ts` — Decides, in one place, what a caller may do to an API key record so clients don't re-derive it. Currently the only action is `revoke`, computed from the caller's `delete:ApiKey` permission and the credential's own state.
- `src/modules/api-keys/services/api-keys.ts` — Service layer for API-key credential CRUD: list, get, mint, and revoke, plus what an owner's account erasure does to their keys. Everything is tenant-scoped: reads and writes narrow to `context.caller.tenantId`, which any `<action>:ApiKey` caller always carries.
- `src/modules/api-keys/services/index.ts` — Barrel for the api-keys module's services. It combines the CRUD functions from `api-keys.ts` and the bearer-token credential resolver from `resolver.ts` into one `apiKeysService` object. The file's own doc comment says `module.ts` installs the `CredentialResolver` into the kernel.
- `src/modules/api-keys/services/notices.ts` — Sends the emails that tell the people who manage API keys what happened to one: its owner left or lost rights (a "replace" notice), or a manager revoked it. Sending is fire-and-forget. The state change has already happened, and a briefly unavailable mail queue must not undo it.
- `src/modules/api-keys/services/owner-changes.ts` — Defines what happens to API keys when their owner's account changes. Keys outlive the owner and keep their fixed rules and keep working (a ban aside). The people who manage keys are mailed a "replace" notice instead. The handlers are fed by the `users` events that `module.ts` subscribes to. They run from the outbox, so a duplicate delivery sends a duplicate mail.
- `src/modules/api-keys/services/resolver.ts` — Implements the `CredentialResolver` that the api-keys module installs into `kernel/authentication.ts`. It turns a presented `sk_...` bearer token into the `Caller` the key names. The key acts as itself: its id is the caller id, and its permissions are the ones it was created with, plus the baseline a stranger holds. Only a banned owner suspends it. `module.ts` only registers the result, from `onRegistered`. The resolution logic lives here.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
