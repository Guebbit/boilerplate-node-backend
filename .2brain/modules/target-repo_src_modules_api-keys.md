---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/modules/api-keys/
files: 34
updated: 2026-12-19T06:44:34.813902+00:00
---

# src/modules/api-keys/

## Purpose

The `api-keys` module owns machine-to-machine credentials. Humans mint, list, fetch and revoke `sk_...` bearer tokens through an admin API. Those tokens can then be presented to other routes, where the module turns them back into a `Caller`. It owns the `apikeys` collection outright. Only a sha256 hash of each secret is stored, and a key can hold only a subset of its minter's permissions.

## Key parts

- **Manifest and public surface**
  - `module.ts` wires routes, event subscriptions, the credential resolver, locales/templates and personal-data handling into the kernel registry.
  - `index.ts` is the barrel for sibling modules. It exports services, email helpers and model types. Credential minting and verification are deliberately not exported.
- **HTTP layer**
  - `routes.ts` defines the `/api-keys` router. Each route is guarded by an `<action>:ApiKey` permission and requires a human session.
  - `controllers/` holds one controller per operation: list, get, mint (`POST`, returns `201` with `Location`) and revoke. The revoke controller is hand-written because a revoke is a state change with no hard-delete counterpart.
  - `openapi.yaml` is the contract. It also declares the module's section of the account data export.
- **Services** (`services/`)
  - `api-keys.ts` handles tenant-scoped list, get, mint and revoke. Mint validates the requested permission subset and expiry, notifies the minter and audits. Revocation is soft and audited.
  - `resolver.ts` implements the `CredentialResolver` that turns a presented token into a `Caller`. It re-floors the caller against the minter's current permissions on every request.
  - `actions.ts` computes what a caller may do to a key. At present that is only `revoke`.
  - `index.ts` combines these into `apiKeysService`.
- **Credentials and persistence**
  - `credentials.ts` mints high-entropy tokens and verifies presented ones by sha256 hash.
  - `model.ts` defines the Mongoose model.
  - `repository.ts` wraps `createRepository`. Its resolve lookup filters revoked and expired rows in the query, so they fail like a key that was never minted.
  - `presenter.ts` maps a stored key to the contract's `ApiKey` shape and computes its effective status.
- **Authorization, audit and email**
  - `authorization.yaml` declares the rules and rule sets for the `ApiKey` subject.
  - `authorization-roles.yaml` declares the grants this module contributes to each role.
  - `audit.ts` registers the mint and revoke audit actions.
  - `emails.ts` holds localized copy for the "minted" notice and the "credentials revoked" notice.
- **Alerts**: `alerts.yaml` and `alerts.test.yaml` hold the module's Prometheus rules and their tests.
- **Tests** (`tests/`)
  - `contract/` checks the admin surface against `openapi.yaml`.
  - `integration/` runs against a real database. It covers permission subsetting, activity stamping, global rate-limit refunds, service outcomes, and revocation driven by account events.
  - `unit/` covers actions, credentials, emails and a schema-contract pin.

## How it connects

- **Kernel and shared**
  - `module.ts` registers the module in the kernel registry.
  - `resolver.ts` installs into `src/kernel/authentication.ts`.
  - `shared/rules/authorization-roles.generated.yaml` is built from `authorization-roles.yaml` by `npm run regenerate`. The same command joins `alerts.yaml` into a root alert-rules file and `alerts.test.yaml` into a root test file.
- **`account`**
  - The `account.sessions_revoked` and `account.authenticator_removed` events make this module revoke the keys a person minted. The integration tests show these events travel through the transactional outbox.
  - `emails.ts` follows the same conventions as `@modules/account/emails`.
- **`users`**
  - A key's use stamps the minter's `lastApiKeyUseAt`, which the inactivity reaper reads.
  - The resolver re-checks the minter's current permissions.
  - One contract test uses a `read:User` key on `GET /users`.
- **`infrastructure`**
  - The global rate limiter refunds requests that carry a resolved api-key, so each partner is bound by its own per-key budget.
- **`access` and `webhooks`**: they appear as graph neighbours. The supplied material doesn't describe a specific relationship, so none is claimed here.
- **Boundary rule**: no other module reads or writes the `apikeys` collection. Siblings may import only from `index.ts`.

## Where to start

- `module.ts`: shows how routes, events, the resolver and personal-data handling are all wired in one place.
- `services/api-keys.ts`: holds the mint and revoke rules. Read `services/resolver.ts` next to see how a bearer token becomes a `Caller`.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_api_keys["src/modules/api-keys/"]
    m_shared["shared/<br/>26 files"]
    m_src["src/<br/>64 files"]
    m_src_infrastructure["src/infrastructure/<br/>94 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_modules_access["src/modules/access/<br/>21 files"]
    m_src_modules_account["src/modules/account/<br/>182 files"]
    m_src_modules_users["src/modules/users/<br/>72 files"]
    m_src_modules_users_services["src/modules/users/services/<br/>21 files"]
    m_src_modules_webhooks["src/modules/webhooks/<br/>72 files"]
    m_src_modules_api_keys --- m_shared
    m_src_modules_api_keys --- m_src
    m_src_modules_api_keys --- m_src_infrastructure
    m_src_modules_api_keys --- m_src_infrastructure_adapters
    m_src_modules_api_keys --- m_src_infrastructure_http
    m_src_modules_api_keys --- m_src_modules_access
    m_src_modules_api_keys --- m_src_modules_account
    m_src_modules_api_keys --- m_src_modules_users
    m_src_modules_api_keys --- m_src_modules_users_services
    m_src_modules_api_keys --- m_src_modules_webhooks
    style m_src_modules_api_keys stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_shared|shared/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_modules_access|src/modules/access/]] · [[target-repo_src_modules_account|src/modules/account/]] · [[target-repo_src_modules_users|src/modules/users/]] · [[target-repo_src_modules_users_services|src/modules/users/services/]] · [[target-repo_src_modules_webhooks|src/modules/webhooks/]]

## Files
- `src/modules/api-keys/alerts.test.yaml` — Promtool-style unit test cases for the alert rules defined in `src/modules/api-keys/alerts.yaml`. The header says the cases are joined into a root test file by `npm run regenerate`. This file holds test cases only. `rule_files` and the evaluation interval belong to the root file.
- `src/modules/api-keys/alerts.yaml` — Defines the Prometheus alert rules owned by the api-keys module. Per the file's header comment, `npm run regenerate` joins these groups into a root-level combined alert-rules file. The file holds rules only. The header and any other groups belong to the root file.
- `src/modules/api-keys/audit.ts` — Declares the audit actions the API-keys module emits and registers them into the app-wide audit action type. Minting and revoking a credential are writes that data-protection or incident questions are likely to be asked about later, so both are audited.
- `src/modules/api-keys/authorization-roles.yaml` — Declares which authorization grants the `api-keys` module contributes to each role. Per the file's header, its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The header points to `docs/understand/authorization-model.md` for background on the model.
- `src/modules/api-keys/authorization.yaml` — Declares the authorization rules and rule sets for the `api-keys` module. It defines which actions can be performed on the `ApiKey` subject (machine-to-machine credentials) and groups those rules into named sets, so permissions can be assigned in bundles.
- `src/modules/api-keys/controllers/delete-api-key.ts` — Express controller for `DELETE /api-keys/:id`. It revokes an API key (a credential). It is hand-written rather than built with `createDeleteController`, because that factory targets the soft/hard delete triplet, and a revoke is a state change with no hard-delete counterpart.
- `src/modules/api-keys/controllers/get-api-key.ts` — Express controller for `GET /api-keys/:id`. It returns a single API key (credential) belonging to the calling tenant, never including its secret. A malformed id, an unknown id, and another tenant's id all produce the same 404 response.
- `src/modules/api-keys/controllers/get-api-keys.ts` — Controller for `GET /api-keys`. It lists the calling tenant's API keys (newest first unless `sort` says otherwise) and never returns a secret. The file only declares the query-parameter schema and delegates the work to the API keys service.
- `src/modules/api-keys/controllers/post-api-key.ts` — Express controller for `POST /api-keys`. It validates the request body, asks the API keys service to mint a credential, and returns a `201 Created` response with a `Location` path to the new key.
- `src/modules/api-keys/credentials.ts` — Handles the one-way hashing half of an API key's lifecycle: minting new credentials and verifying presented ones. Keys are stored as a sha256 hash (via `hashToken`), not encrypted, because a credential is only ever verified, never re-signed with. The tokens are high-entropy (`randomBytes`), so slow hashes like bcrypt/argon2 would add per-request cost without any security benefit.
- `src/modules/api-keys/emails.ts` — Holds the copy for every email the api-keys module sends, resolved into finished strings. It follows the same rule as `@modules/account/emails`: language is an argument, the output is finished text, and the template only interpolates. There are two mails. One goes to the person who just minted a credential. The other goes when their credentials were revoked wholesale, either because the account may be compromised or because a staff member's last authenticator app was removed.
- `src/modules/api-keys/index.ts` — Public barrel for the api-keys module. It is the only surface sibling modules may import from. It re-exports the module's services, email helpers, and model types. Per its header comment, credential minting and verification stays internal to the module and is deliberately not exported here.
- `src/modules/api-keys/model.ts` — Defines the Mongoose model for the `apikeys` collection, the one collection the api-keys module owns. Each document is a minted machine-to-machine credential. Only a sha256 `hash` of the secret is stored, never the secret. A database leak alone therefore can't forge a credential.
- `src/modules/api-keys/module.ts` — Module manifest for `api-keys`, the machine-to-machine credentials feature (mint, list, revoke, and authenticating requests with `sk_...` bearer tokens). It wires the module's routes, event subscriptions, credential resolver, locales/templates, and personal-data handling into the kernel registry. The module owns the `apikeys` collection outright; no other module reads or writes it.
- `src/modules/api-keys/openapi.yaml` — OpenAPI 3.1.0 contract for the `api-keys` module. It defines the endpoints and schemas for machine-to-machine credentials: listing, minting, fetching and revoking them. It also declares the module's section of the account data export.
- `src/modules/api-keys/presenter.ts` — Converts a stored API-key credential into the wire shape declared by `openapi.yaml`, and computes a key's effective status. It is the single place where a stored credential becomes the contract's `ApiKey`. The plaintext `secret` is not handled here: `mint()` in `src/modules/api-keys/services/api-keys.ts` adds it on top of this shape, since a secret is minted and never stored.
- `src/modules/api-keys/repository.ts` — Data-access layer for the `apikeys` collection. It wraps the shared `createRepository` factory's CRUD and adds API-key-specific queries the factory has no shape for. The most important is the credential-resolve lookup, which filters revoked and expired rows in the query itself so they fail exactly like a key that was never minted.
- `src/modules/api-keys/routes.ts` — Defines the Express router for the `/api-keys` admin surface. It exposes list, read, mint and revoke operations for API keys, each guarded by an `<action>:ApiKey` permission rule. All routes require a human session. The credentials this module mints are meant to be presented to other routes, never to these.
- `src/modules/api-keys/services/actions.ts` — Decides, in one place, what a caller may do to an API key record so clients don't re-derive it. Currently the only action is `revoke`, computed from the caller's `delete:ApiKey` permission and the credential's own state.
- `src/modules/api-keys/services/api-keys.ts` — Service layer for API key (machine-to-machine credential) CRUD: list, get, mint, and revoke. Everything is tenant-scoped to `context.caller.tenantId`. Minting validates the requested permission subset and expiry, stores the key, notifies the minter, and audits. Revocation is soft and audited.
- `src/modules/api-keys/services/index.ts` — Barrel for the api-keys module's services. It combines the CRUD functions from `api-keys.ts` and the bearer-token credential resolver from `resolver.ts` into one `apiKeysService` object. The file's own doc comment says `module.ts` installs the `CredentialResolver` into the kernel.
- `src/modules/api-keys/services/resolver.ts` — Implements the `CredentialResolver` that the api-keys module installs into `src/kernel/authentication.ts`. It turns a presented `sk_...` bearer token into the `Caller` it names. The caller is re-floored against the key minter's *current* permissions on every request. `module.ts` only registers the result (from `onRegistered`). The resolution logic lives here.
- `src/modules/api-keys/tests/contract/api-keys.contract.test.ts` — Contract tests for the `/api-keys` admin surface (list, read, mint, revoke) checked against the bundled `openapi.yaml`. Every route needs a human session (`bearerAuth`). Credentials minted here are exercised against other routes in `tests/cross-cutting/`, with one exception: a single test mints a `read:User` key and uses it on `GET /users`.
- `src/modules/api-keys/tests/integration/activity.test.ts` — Integration test verifying that using an API key counts as activity for the account that minted it. The inactivity reaper reads `lastApiKeyUseAt`, so a key-only account must not look idle. The test also checks that both stamps are throttled: the key's `lastUsedAt` to one minute, and the minter's `lastApiKeyUseAt` to one day.
- `src/modules/api-keys/tests/integration/api-keys.test.ts` — Integration test suite for the API-keys module, run against a real test database. It verifies that a credential holds only a subset of its minter's permissions. That rule is enforced at mint time (`isMintable` in `src/modules/api-keys/services/api-keys.ts`) and re-checked at every use through the credential resolver, using what the minter holds *now*. A mocked repository could only prove the mint-time half.
- `src/modules/api-keys/tests/integration/global-limit-refund.test.ts` — Integration test verifying that the global rate limiter ("browsing brake") refunds requests carrying a resolved api-key. Partners sharing one exit address are then bound by their own per-key budget rather than one shared global budget. Most cases use a trivial stand-in handler, because the property belongs to the limiter and not to `getAuth`. The last case mounts the real `getAuth`.
- `src/modules/api-keys/tests/integration/outcomes.test.ts` — Integration tests for what the API-key (credential) service answers, audits and mails. They cover listing, the one-year expiry ceiling, the wording of refusals, audit rows and mail locale. They pin these outcomes at the service door because the HTTP-level contract suite is outside the mutation ruler. Permission-subset rules are owned by `api-keys.contract.test.ts`.
- `src/modules/api-keys/tests/integration/revoked-by-account.test.ts` — Integration test that proves the `account` module actually emits `account.sessions_revoked` where the session epoch moves, and that the `api-keys` module reacts by ending the keys a person minted. It drives real HTTP flows (logout everywhere, password reset, email-change undo) and checks the key's credential disappears. The event-handling logic itself is covered separately in `api-keys.contract.test.ts`.
- `src/modules/api-keys/tests/integration/revoked-by-authenticator-removal.test.ts` — Integration test that checks the `account.authenticator_removed` outbox event is written in the same transaction as the removal of a staff member's last authenticator app (2FA disable). It also checks that the `api-keys` module hears the event and revokes the API keys minted under that app. The tests cover the success path, transient-failure retry, outbox-insert failure, and a non-staff account.
- `src/modules/api-keys/tests/integration/sessions-revoked-outbox.test.ts` — Integration test verifying that the `account.sessions_revoked` event travels through the transactional outbox. The event commits together with the credential write and epoch bump, and a failing `api-keys` consumer is retried by the relay rather than logged and dropped. Scenarios are driven over HTTP, the way a real password reset and a "logout everywhere" arrive.
- `src/modules/api-keys/tests/unit/actions.test.ts` — Unit tests for `actionsForRows` from `src/modules/api-keys/services/actions.ts`. They check which actions a caller may perform on an API key (credential) row. The only action is revoking, which requires the `delete:ApiKey` key and is unavailable once the credential is already revoked.
- `src/modules/api-keys/tests/unit/credentials.test.ts` — Unit tests for the one-way hashing half of an API key's lifecycle: minting, parsing and verifying. They exercise the exports of `src/modules/api-keys/credentials.ts`.
- `src/modules/api-keys/tests/unit/emails.test.ts` — Unit tests for the two notice emails built by the api-keys module: the "minted" notice and the "revoked" notice. They check that every part of the content is present in the recipient's locale and that the revoked notice names the event that caused it.
- `src/modules/api-keys/tests/unit/schema-contract.test.ts` — Unit test that pins the declared contract of `apiKeySchema`: which paths are required, which indexes exist and with what options, and which schema options are set. It exists because a dropped `required` or a detached `unique` doesn't change what a valid document looks like, so integration tests that only save valid fixtures can't catch it. It follows the same pattern as other modules' `schema-contract.test.ts`.

---
[[target-repo_INDEX|← target-repo index]]
