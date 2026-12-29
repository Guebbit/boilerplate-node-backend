---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/personal-tokens/
files: 24
updated: 2026-12-29T06:52:00.005512+00:00
---

# src/modules/personal-tokens/

## Purpose

The `personal-tokens` module lets a person create `pat_…` personal access tokens for their own scripts. A token acts as its owner, within the rules the owner gave it, and never beyond what the owner holds at that moment. The module owns the `personaltokens` collection. It covers creating, listing, reading and revoking tokens, and it resolves a presented bearer token back to its owner. It sits outside the e-commerce standard, so it can be lifted into a project that isn't a shop.

## Key parts

- **Manifest and contract**: `module.ts` is the manifest entry. `openapi.yaml` is the API contract, covering owner and staff endpoints, the module's error code, its contribution to the account data export, and its schemas. `index.ts` is the public barrel that limits what other code can import.
- **Routes and controllers**: `routes.ts` defines two routers. One serves a user's own tokens under `/account`. The other gives staff access to every person's tokens under `/personal-tokens`. Each route runs `getAuth`, `isAuth` and `noStore`, then its own `requirePermission` check. The module uses `isAuth` (a session) rather than `isAuthOrOwnerToken`, because a token never manages tokens. The `controllers/` files cover create, list, get one, get options (what a new token may hold now) and revoke. The revoke controller is hand-written.
- **Services**: `services/personal-tokens.ts` holds the tenant-scoped logic for list, read, create, revoke and what an owner's erasure does to their tokens. Creation validates the rules, mints the token, audits and emails the owner. Revocation is soft and audited, and it emails the owner when staff did it. `services/resolver.ts` is the `CredentialResolver` for kind `personal_token`. It turns a bearer string into the token and its owner, and the kernel decides what the token may do. `services/index.ts` combines both into one `personalTokensService` object.
- **Data**: `model.ts` is the Mongoose schema. Only a sha256 `hash` is stored, never the secret. `repository.ts` wraps the shared repository factory. It adds the resolver's lookup, which filters revoked and expired rows in the query, plus bulk revoke and delete. `presenter.ts` is the one place a stored token becomes the wire shape and its current status is derived. It does not handle the plaintext secret, which `create()` adds on top.
- **Credentials**: `credentials.ts` mints and verifies `pat_…` tokens. It is a thin wrapper over `@infrastructure/security/opaque-credential`, bound to `PERSONAL_TOKEN_PREFIX`. It is internal to the module.
- **Authorization**: `authorization.yaml` declares the rules and rule sets for listing, creating and revoking tokens. `authorization-roles.yaml` declares which role or audience gets which grants. It is merged into `shared/rules/authorization-roles.generated.yaml` by `npm run regenerate`.
- **Audit, email and config**: `audit.ts` registers audit actions for creating and revoking a token. It adds them to the app-wide audit action type by module augmentation. Acts done with a token are not covered there, because the request context records them. `emails.ts` builds localized email text, with three mails that all go to the token's owner. `config.ts` and `frontend-links.yaml` define where those emails link in the frontend.
- **Test support**: `tests/factories.ts` creates real tokens through the real `create` service, so their secrets resolve. `tests/spec-world.ts` supplies a live token so the sweeps can fill the `{id}` placeholder on the token routes.

## How it connects

- **`src/kernel/`**: the resolver is installed into `src/kernel/authentication.ts` for kind `personal_token`. The kernel builds the request context from the returned owner and caps the token at the owner's rules.
- **`src/infrastructure/`**: the module uses the shared repository and persistence layer, HTTP middleware, config, and observability. It uses `@infrastructure/security/opaque-credential` for credential minting and verification. Its own audit actions plug into the app-wide audit type.
- **`src/modules/account/` and `src/modules/account/session/`**: the self-service routes live under `/account` and require a session. The module also contributes to the account data export.
- **`src/modules/users/`**: tokens belong to a user, and owner erasure affects their tokens.
- **`src/modules/access/`**: this is the authorization side. The module's rules and role grants feed the generated authorization config.
- **`src/modules/api-keys/`**: the revoke controller follows the same hand-written pattern as `api-keys`. That is the only relationship the evidence supports.
- **`src/modules/notes/`**: no relationship is documented in the module's files.

## Where to start

- `module.ts`, for the module's role and what it owns.
- `services/personal-tokens.ts`, for the core create, revoke and erasure behavior. Then `services/resolver.ts` for how a bearer token becomes a request's owner.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_personal_tokens["src/modules/personal-tokens/"]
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
    m_src_modules_api_keys["src/modules/api-keys/<br/>24 files"]
    m_src_modules_notes["src/modules/notes/<br/>42 files"]
    m_src_modules_users["src/modules/users/<br/>38 files"]
    m_src_modules_users_services["src/modules/users/services/<br/>22 files"]
    m_src_modules_personal_tokens --- m_src_infrastructure
    m_src_modules_personal_tokens --- m_src_infrastructure_adapters
    m_src_modules_personal_tokens --- m_src_infrastructure_config
    m_src_modules_personal_tokens --- m_src_infrastructure_http
    m_src_modules_personal_tokens --- m_src_infrastructure_observability
    m_src_modules_personal_tokens --- m_src_infrastructure_persistence
    m_src_modules_personal_tokens --- m_src_kernel
    m_src_modules_personal_tokens --- m_src_modules_access
    m_src_modules_personal_tokens --- m_src_modules_account
    m_src_modules_personal_tokens --- m_src_modules_account_session
    m_src_modules_personal_tokens --- m_src_modules_api_keys
    m_src_modules_personal_tokens --- m_src_modules_notes
    m_src_modules_personal_tokens --- m_src_modules_users
    m_src_modules_personal_tokens --- m_src_modules_users_services
    style m_src_modules_personal_tokens stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_access|src/modules/access/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_account_session|src/modules/account/session/]] · [[boilerplate-node-backend_src_modules_api-keys|src/modules/api-keys/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]] · [[boilerplate-node-backend_src_modules_users|src/modules/users/]] · [[boilerplate-node-backend_src_modules_users_services|src/modules/users/services/]]

## Files
- `src/modules/personal-tokens/audit.ts` — Declares the audit action vocabulary for the personal-tokens module and registers it into the app-wide audit action type by module augmentation. Creating and revoking a token are the writes that incident questions get asked about later, so they get their own audit actions. An act done *with* a token is not covered here. The request's own context records it, with the owner as `actorUserId` and the token as `actorCredentialId` (`pat_` + 8).
- `src/modules/personal-tokens/authorization-roles.yaml` — Declares which authorization grants each role or audience receives from the personal-tokens module. Per the header comment, its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The authorization model is documented in `docs/understand/authorization-model.md`.
- `src/modules/personal-tokens/authorization.yaml` — Declares the authorization rules and rule sets for the `personal-tokens` module. It defines who may list, create and revoke `PersonalToken` records, and bundles those rules into named sets that can be granted to roles.
- `src/modules/personal-tokens/config.ts` — Defines the `personal-tokens` module's configuration: where its emails link to in the paired frontend. It declares one environment setting for the link template and exposes a helper that builds the final link for a given locale.
- `src/modules/personal-tokens/controllers/delete-personal-token.ts` — Express controllers for revoking personal tokens. It covers two routes: `DELETE /account/personal-tokens/:id` (the caller revokes their own token) and `DELETE /personal-tokens/:id` (staff revoke any person's token). The file is hand-written, like the `api-keys` revoke, because a revoke is a state change and has no hard-delete counterpart.
- `src/modules/personal-tokens/controllers/get-personal-token-options.ts` — Express controller for `GET /account/personal-tokens/options`. It reports what a new personal token may hold for the current caller: the permissions a creation request would accept now, and the latest allowed expiry date.
- `src/modules/personal-tokens/controllers/get-personal-token.ts` — Express controller for `GET /account/personal-tokens/:id`. It returns one of the caller's own personal tokens, without its secret. Malformed ids, unknown ids, another person's tokens and another tenant's tokens all answer 404.
- `src/modules/personal-tokens/controllers/get-personal-tokens.ts` — Defines the two HTTP list controllers for personal tokens: `GET /account/personal-tokens` (the caller's own tokens) and `GET /personal-tokens` (every person's tokens, for staff). Neither response contains a secret.
- `src/modules/personal-tokens/controllers/post-personal-token.ts` — Express controller for `POST /account/personal-tokens`. It validates the request body, asks the personal-tokens service to create a token for the authenticated caller, and replies with a "created" response.
- `src/modules/personal-tokens/credentials.ts` — Thin wrapper that mints and verifies `pat_…` personal tokens. It reuses the generic opaque-credential (`sk_…`-style) machinery from `@infrastructure/security/opaque-credential` and binds it to this module's `PERSONAL_TOKEN_PREFIX`.
- `src/modules/personal-tokens/emails.ts` — Builds the content of every email the personal-tokens module sends, as finished, localized strings. Language is an argument, and the output is final text: templates only interpolate. All three mails go to the token's owner, and each links to the owner's tokens page.
- `src/modules/personal-tokens/frontend-links.yaml` — A small YAML file that declares the frontend link paths used by the personal-tokens module. It keeps the frontend route in configuration instead of hard-coding it in module code.
- `src/modules/personal-tokens/index.ts` — Public barrel for the personal-tokens module. It defines which parts of the module other code can import. Everything else stays internal. The header says `credentials.ts` is internal because making and verifying a token is the module's own concern.
- `src/modules/personal-tokens/model.ts` — Defines the Mongoose schema and model for the single collection this module owns, `personaltokens`, with one document per personal token. The secret is never stored. Only `hash`, a sha256 digest, is kept, so a database leak alone cannot forge a token.
- `src/modules/personal-tokens/module.ts` — Manifest entry for the `personal-tokens` module. It lets a person create a `pat_…` personal access token for their own script. The token acts as that person, within the rules they gave it, and never beyond what they hold at that moment. The module sits outside the e-commerce standard and was built for the proof of concept, so it can be lifted into a project that isn't a shop. It owns the `personaltokens` collection outright.
- `src/modules/personal-tokens/openapi.yaml` — OpenAPI 3.1 contract for the `personal-tokens` module (version 0.1.0). It defines the API for personal access tokens (`pat_<prefix>_<secret>`). These are tokens a person creates for their own scripts, which act as that person within the rules they chose. The file covers the endpoints for the owner and for staff, the module's error code, its contribution to the account data export, and its schemas and security scheme.
- `src/modules/personal-tokens/presenter.ts` — Converts a stored personal token into the wire shape that `openapi.yaml` declares, and derives a token's current status. The module doc calls it "the one place" this conversion happens. The plaintext `secret` is not handled here. `create()` in `scenarios/personal-tokens.ts` adds it on top of this shape, because a secret is generated and never stored.
- `src/modules/personal-tokens/repository.ts` — Data-access layer for the `personaltokens` collection. It wraps the shared repository factory's CRUD and adds token-specific queries: the resolver's lookup, which filters revoked and expired rows in the query itself, plus bulk revoke and delete operations.
- `src/modules/personal-tokens/routes.ts` — Defines the two Express routers of the `personal-tokens` module. One serves a user's own tokens under `/account`. The other gives staff access to every person's tokens under `/personal-tokens`. Every route runs `getAuth`, `isAuth` and `noStore`, then its own `requirePermission` check. The file uses `isAuth` (a session), not `isAuthOrOwnerToken`, because a token never manages tokens.
- `src/modules/personal-tokens/services/index.ts` — Barrel file for the personal-tokens module's `services/` folder. It combines the CRUD functions from `personal-tokens.ts` and the bearer-token credential resolver from `resolver.ts` into one `personalTokensService` object. Controllers and sibling code are meant to call through this object instead of the bare functions.
- `src/modules/personal-tokens/services/personal-tokens.ts` — Service layer for personal access tokens: listing and reading them (a caller's own, or everyone's for staff), validating and creating them, revoking them, and handling what an owner's erasure does to their tokens. All operations are tenant-scoped. Creation validates the rules, mints the token, audits and mails the owner. Revocation is soft, is audited, and mails the owner when staff did it.
- `src/modules/personal-tokens/services/resolver.ts` — This file is the `CredentialResolver` that the personal-tokens module installs into `src/kernel/authentication.ts` for kind `personal_token`. It turns a presented `pat_…` bearer string into the token and the person it acts for. It does not decide what the token may do. The kernel builds the request context from the returned owner and caps the token at the owner's rules.
- `src/modules/personal-tokens/tests/factories.ts` — Test setup helpers for the personal-tokens module. They create a real token through the real `create` service, so tests that drive the mounted chain get a secret that `resolveCredential` recognises. The secret is generated, never hand-written. The file also seeds filler tokens directly into the store.
- `src/modules/personal-tokens/tests/spec-world.ts` — Declares what the `personal-tokens` module contributes to the sweeps' shared "world". It supplies a live personal token owned by the account the sweep runs as. That token's id fills the `{id}` placeholder on the `/account/personal-tokens/` and `/personal-tokens/` routes.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
