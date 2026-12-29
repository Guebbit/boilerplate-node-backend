---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/locales/
files: 40
updated: 2026-12-29T06:51:22.741942+00:00
---

# src/modules/locales/

## Purpose

The `locales` module manages translations for the API and its clients. It serves language manifests and message dictionaries, and it lets admins register, edit, activate, and delete languages. Admins can also edit per-key translation entries for each app (a translation keyspace) and translations of other modules' entities. It has two tiers that never merge. Deployed files are loaded into i18next at boot. Runtime overrides are stored per (language, app, key) in the database. Neither tier is awaited on the request path, so a database outage only makes the override overlay stale.

## Key parts

- **Wiring and contract**
  - `module.ts` is the manifest entry. It declares routes, config, language-neutral read paths, own locale files and personal-data handling, and it builds the `translatables` lookup in `onRegistered`.
  - `index.ts` is the public barrel. It exports the service API and model types.
  - `openapi.yaml` is the HTTP contract and explains the translation design.
- **Apps and config**
  - `config.ts` and `apps.ts` define which apps this deployment serves. The app set comes from configuration, not data, and exactly one app is the `backend`. The rest are `frontend`.
- **HTTP layer**
  - `routes.ts` mounts the router at `/locales`. Public GETs serve dictionaries, and writes are admin-gated and invalidate the Redis cache by tag.
  - `controllers/` holds thin adapters over `localeService`:
    - locale reads and the manifest;
    - messages for clients;
    - entry CRUD and bulk PUT/PATCH imports;
    - language create, update, delete, activate and deactivate;
    - per-entity translations.
  - `presenters.ts` converts entry documents to the wire shape.
- **Service layer (`services/`)**
  - `index.ts` combines the functions into the single `localeService` object.
  - `languages.ts` handles language rows.
  - `entries.ts` handles paged reads, single-entry CRUD and bulk import.
  - `messages.ts` builds nested message trees, one for clients and one for the API's own overlay.
  - `translations.ts` and `translatables.ts` handle entity translations through the `translatables` registry.
  - `capabilities.ts` merges static (file) and dynamic (database) languages into one manifest.
  - `actions.ts` decides what a caller may do to a language.
  - `keys.ts` holds the dotted-key rules.
  - `overlay.ts` triggers the overlay refresh after writes.
- **Persistence**
  - `model.ts` defines the Mongoose schemas for the runtime-override collections.
  - `repository.ts` holds the queries. Every write to `localeentries` goes through a function here that also bumps the language's `revision` in the same transaction. Clients use `revision` to know when to re-download, and imports use it as the `If-Match` fence.
- **Access and audit**
  - `authorization.yaml` defines the actions on the `Locale` subject and groups them into named sets.
  - `authorization-roles.yaml` assigns those sets to roles. It is merged into the generated shared rules by `npm run regenerate`.
  - `audit.ts` declares the audit actions. Reads are not audited.
- **Testing**
  - `factories.ts` builds seed fixtures for language and entry rows.
  - `tests/` holds the persisting factories, contract-test setup and the app-id fixture.

## How it connects

- **`src/kernel/`**: `module.ts` is the manifest the kernel loads. The `onRegistered` hook runs once all modules are known and builds the `translatables` lookup. `locales` cannot import `src/modules/*`, so this hook is how it learns about other modules' translatable entities.
- **`@infrastructure/i18n`**: it layers the backend app's overrides over the deployed files. It rebuilds the overlay at boot, on a timer and after writes, and the services trigger that refresh through `overlay.ts`. This module is not part of the dependency list above, but it is the main runtime partner.
- **`src/infrastructure/persistence/`**: supplies the Mongo access that `model.ts` and `repository.ts` build on, including the transactions that keep `revision` in step with entry writes.
- **`src/infrastructure/http/`**: supplies the Express controller and router plumbing, the ETag and `If-Match` handling, and the shared `createUpdateController` factory.
- **`src/infrastructure/config/`**: carries the config slice that `apps.ts` reads.
- **`shared/`**: `authorization-roles.yaml` is merged into `shared/rules/authorization-roles.generated.yaml`.
- **Other modules**: they may import only `index.ts`, the barrel.

## Where to start

- `module.ts`: shows the whole module at once, covering routes, config, the two tiers and the registration hook.
- `services/index.ts`, then `repository.ts`: the first shows the service surface the controllers call. The second shows the `revision`-bump invariant that the write paths rely on.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_locales["src/modules/locales/"]
    m_shared["shared/<br/>35 files"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_locales --- m_shared
    m_src_modules_locales --- m_src_infrastructure
    m_src_modules_locales --- m_src_infrastructure_adapters
    m_src_modules_locales --- m_src_infrastructure_config
    m_src_modules_locales --- m_src_infrastructure_http
    m_src_modules_locales --- m_src_infrastructure_observability
    m_src_modules_locales --- m_src_infrastructure_persistence
    m_src_modules_locales --- m_src_kernel
    style m_src_modules_locales stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_shared|shared/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]]

## Files
- `src/modules/locales/apps.ts` — Defines which apps (translation keyspaces) this deployment holds words for. An app is one consumer of the translation service, and entries are identified by (language, app, key), so two apps can share a key with unrelated strings. The app set comes from configuration, not data, so an admin or import typo can't create a keyspace nobody serves. Exactly one app is the `backend`, which is the API's own copy layered over deployed files by `@infrastructure/i18n`. All others are `frontend`. `GET /locales/apps` publishes the list.
- `src/modules/locales/audit.ts` — Declares the audit action strings the locales module emits. Each action is a write that changes what users read. Reads are deliberately not audited, so these rows are the only history. The actions are registered by type augmentation rather than a shared enum (the rationale is in `src/modules/account/audit.ts`).
- `src/modules/locales/authorization-roles.yaml` — Declares which authorization grants the locales module gives to each role and audience. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. Background is in `docs/understand/authorization-model.md`.
- `src/modules/locales/authorization.yaml` — Declares the authorization rules and rule sets for the `locales` module. It defines which actions can be performed on the `Locale` subject, and groups those actions into named sets that can be assigned to roles.
- `src/modules/locales/config.ts` — Defines the locales module's configuration slice: which translation apps this deployment holds words for. The values are not read directly from this file; they are read through `./apps.ts`.
- `src/modules/locales/controllers/delete-locale-entry.ts` — Express controller for `DELETE /locales/:locale/apps/:app/entries/:entryId` (admin). It is a thin HTTP adapter over `localeService.removeEntry`: it removes one key from one language only, leaving other languages' rows for that key intact. It responds with no body; the removed key is recorded in the audit trail instead.
- `src/modules/locales/controllers/delete-locale.ts` — Controller for `DELETE /locales/:locale` (admin). It is a thin HTTP adapter over `localeService.removeLanguage`, which removes a language and every string translated into it. On success it returns an empty 204 response.
- `src/modules/locales/controllers/get-entity-translations.ts` — Express controller for `GET /locales/translations/:entityType/:id` (admin). It is a thin HTTP adapter over `localeService.getEntityTranslations`, returning every locale the given entity has a translation row for in a single response.
- `src/modules/locales/controllers/get-locale-apps.ts` — Express controller for `GET /locales/apps`. It is a thin HTTP adapter that returns every app this deployment holds words for, delegating the lookup to `localeService.listApps()` so the data source can change without the controller knowing. The response is public, cacheable, and identical for every caller (no user data).
- `src/modules/locales/controllers/get-locale-entries.ts` — Express controllers for the admin read endpoints of a locale's dictionary entries. It is a thin HTTP adapter over `localeService`. It validates query input, calls the service, and writes the response with an ETag.
- `src/modules/locales/controllers/get-locale-messages.ts` — Express controller for `GET /locales/:locale/messages`. It is a thin HTTP adapter over `localeService.readMessages`. It returns the client's dictionary for one language, nested to match `GET /locales/:locale`. The endpoint is public and cacheable.
- `src/modules/locales/controllers/get-locales.ts` — Express controllers for the read side of the locales API: the manifest of languages (`GET /locales`), a single language row (`GET /locales/:locale`), and this API's own filesystem-backed message dictionary for one language (`GET /locales/:locale/dictionary`).
- `src/modules/locales/controllers/post-locale-activation.ts` — Express controllers for `POST /locales/:locale/activate` and `POST /locales/:locale/deactivate`, the admin action endpoints that switch a language on or off. The controllers are thin. Refusals, cache clearing, overlay refresh and the audit row all live in the locale service. These handlers only run the service call and map the result to a response.
- `src/modules/locales/controllers/post-locale-entry.ts` — Express controller for `POST /locales/:locale/apps/:app/entries` (admin). It adds a single key to an app's locale dictionary, delegating to the locale service and replying with `201 Created` plus a `Location` header.
- `src/modules/locales/controllers/post-locale.ts` — Express controller for the admin-only `POST /locales` endpoint, which registers a new language in the dynamic tier. A newly registered language that is switched on can be served immediately: later requests are negotiated against the updated list, and translated text and search follow. The API's own messages fall back to the default language until a dictionary file is deployed for it. Editing and deletion live in `./update-locale.ts` and `./delete-locale.ts`.
- `src/modules/locales/controllers/put-locale-entry.ts` — Express controller for `PUT /locales/:locale/apps/:app/entries/:entryId` (admin). It edits the value of a single locale entry. The app is a path segment, so a PUT replaces exactly what the GET on the same URI lists.
- `src/modules/locales/controllers/update-entity-translations.ts` — Thin Express HTTP adapters for `PUT` and `PATCH /locales/translations/:entityType/:id` (both admin). They validate the request, apply an `If-Match` precondition, call the locale service, and return the entity's updated translations. PUT replaces the whole set (a stored locale the body doesn't name is deleted, and fields a sent locale omits are cleared). PATCH merges per RFC 7396 (an object merges field by field, `null` deletes, an absent key is left alone). It mirrors the replace/merge split used by `update-locale-entries.ts`.
- `src/modules/locales/controllers/update-locale-entries.ts` — Express controllers for the two bulk imports of an app's locale entries. PUT replaces the whole set (unsent keys are deleted); PATCH merges (unsent keys are untouched, `null` deletes). They are separate methods rather than one route with a flag, so a mis-set boolean can't silently empty a dictionary.
- `src/modules/locales/controllers/update-locale.ts` — Defines the HTTP controllers for `PUT /locales/:locale` (full replace) and `PATCH /locales/:locale` (partial merge). Both are produced by the shared `createUpdateController` factory. The locale tag identifies the dictionary that every entry references, so it is read only from the URL path and never from the request body.
- `src/modules/locales/factories.ts` — Builds test/seed fixtures for the locales module: one for a language row and one for a translated-string entry row. The two are separate because the collections are addressed differently (a language by a pinned `_id`, an entry by the pair `(locale, key)`). Both pin an id, because `insertIfAbsent`/`upsertById` key their idempotency on it. Fields a factory doesn't set fall through to the schema `default:` values in `./model`, so seeded data reflects the schema rather than the factory's guesses.
- `src/modules/locales/index.ts` — Public barrel for the `locales` module. It is the only surface that sibling modules may import. It re-exports the module's service API and its model types, and nothing else.
- `src/modules/locales/model.ts` — Defines the Mongoose schemas, document types, and helper functions for the locales module's runtime-edit (OVERRIDE tier) collections. These collections are never awaited on the request path. `t()` reads them only through an overlay that `@infrastructure/i18n` rebuilds at boot, on a timer, and after a write. If Mongo is down or a key is malformed, the overlay goes stale, but requests still resolve their own copy.
- `src/modules/locales/module.ts` — Manifest entry for the `locales` module. It declares the module's routes, config slice, language-neutral read paths, own locale files, and personal-data handling. It also wires the module into the kernel once all modules are known. The module has two tiers that never merge: deployed files loaded into i18next at boot, and runtime overrides stored per (language, app, key). Neither is awaited on the request path, so a database outage only leaves the overlay stale.
- `src/modules/locales/openapi.yaml` — OpenAPI 3.1.0 contract (`locales — module contract`, version `0.1.0`) for the locales module. It documents the module's HTTP surface and error codes, and its header comments explain the translation design: which tiers exist, what apps are, and how `messages` differ from `entries`.
- `src/modules/locales/presenters.ts` — Converts a locale entry document into its wire shape (`LocaleEntry`) for single-document write responses. Stored documents are typed as stored, not as the API contract promises, so this presenter centralizes the conversion instead of scattering casts.
- `src/modules/locales/repository.ts` — Holds the queries for the two locale collections: languages (`localeModel`) and dictionary entries (`localeEntryModel`). It also enforces one invariant. Every write to `localeentries` goes through a function here that also bumps the language's `revision`, in the same transaction. That revision is how clients know when to re-download. It is also the `If-Match` fence for imports, so a row written before its bump would let a stale import through.
- `src/modules/locales/routes.ts` — Express router for locale discovery and translation administration, mounted at `/locales`. Public GET reads let unauthenticated clients fetch dictionaries. All writes are admin-gated and invalidate the shared Redis cache by tag.
- `src/modules/locales/services/actions.ts` — Decides what a caller may do to a language, in one place, so no client re-derives the rules. It combines the state half (is the language on, is it the fallback) with the caller half (the `update:Locale` and `delete:Locale` keys) in `languageActions`. The presenter only maps the finished result.
- `src/modules/locales/services/capabilities.ts` — Builds the locale manifest: which languages a deployment offers and what each can do. It merges two tiers, languages deployed as files ("static") and languages registered as database rows ("dynamic"). The result is one list that doesn't treat the two as the same capability. It also backs the single-language read and the answer to a write on a language row.
- `src/modules/locales/services/entries.ts` — Service layer for locale entries: the translated key/value rows of one language, scoped to one app. It handles paged reads, single-entry CRUD and bulk import. Every write is narrowed to a single app, because a key is unique only within one app's keyspace and collisions only matter inside the tree they share. It returns `ResponseSuccess`/`ResponseReject` objects rather than throwing.
- `src/modules/locales/services/index.ts` — Barrel for the locale service layer. It gathers the functions from the per-flow files in `services/` and exposes them as one object, `localeService`. That object is the only name that controllers, `module.ts` and tests import from the services folder. The header comments say nothing here is awaited by `t()` or the locale middleware. The overrides these functions write reach `t()` only through an overlay that is rebuilt off the request path.
- `src/modules/locales/services/keys.ts` — Holds the key rules for translation keys: everything that decides whether a dotted key can be stored and rendered. It is internal to `services/` and shared by `entries.ts` and `messages.ts`, with no single owner. It is pure and database-free. Its rules return a rejection rather than a verdict, so they stay in `services/`.
- `src/modules/locales/services/languages.ts` — Service functions for the language rows of the locales module: registering a language, editing its display fields, switching it on or off, and deleting it with everything translated into it. It also hosts the shared rules other services reuse: the standard "language not found" rejection and the refusal of unknown apps on writes (which would otherwise store invisible copy).
- `src/modules/locales/services/messages.ts` — Provides the two reads that serve stored translation copy: the overrides a frontend client downloads for one language, and the overrides the API itself overlays on its built-in i18n. Both turn flat repository rows into nested message trees via `buildMessageTree`. They differ in which app's keyspace they may serve: frontend apps only for clients, the backend app only for the API.
- `src/modules/locales/services/overlay.ts` — Small helper module that triggers a refresh of the database-backed locale overlay after writes that may have changed it. Both `entries.ts` and `languages.ts` route their write paths through it, so a new write path gets the refresh by construction instead of its controller having to remember it.
- `src/modules/locales/services/translatables.ts` — Holds the `translatables` registry as seen by the `locales` module: a lookup from `entityType` to its `TranslatableTarget`. The module never builds it. `locales` cannot import `src/modules/*`, so the module's `onRegistered` hook builds the lookup with `resolveTranslatables(modules)` once all enabled modules are known and passes it in here.
- `src/modules/locales/services/translations.ts` — The translator's entry point for an entity's non-default-language text. It reads every locale an entity has and validates and applies PATCH/PUT writes. It is generic over whatever the `translatables` registry declares. It never writes the entity's own collection except to stamp it edited, because the entity's own text is the default language and only the other languages are stored as rows.
- `src/modules/locales/tests/contract/support.ts` — Shared setup helper for the locales contract test suites. It registers a language through the real `POST /locales` route, so tests can start from an existing locale without duplicating request code.
- `src/modules/locales/tests/factories.ts` — Test-database locale factories. The builder (`makeLocale`) lives one level up, in the module's `factories.ts`. This file only persists what that builder returns, through the real locale repository.
- `src/modules/locales/tests/unit/apps.fixture.ts` — A tiny test fixture that supplies the two app ids the locales test suite writes rows under: the demo backend and frontend apps. The values are read from the app registry instead of being hard-coded, so tests can't drift from what the service accepts.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
