---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/modules/locales/
files: 55
updated: 2026-12-14T14:25:01.060792+00:00
---

# src/modules/locales/

## Purpose

The `locales` module manages language support and translated text for the deployment. It serves a manifest of available languages, client dictionaries, and admin endpoints to register languages, edit per-key entries, and translate entity fields. It has two tiers that never merge: deployed dictionary files (static languages) and runtime override rows stored in Mongo (dynamic languages). Nothing on the request path waits on the override tier. `t()` reads it through an overlay rebuilt off-path, so a database outage only makes the overlay stale.

## Key parts

- **Module wiring**: `module.ts` is the manifest. It declares routes, the config slice, message files and personal-data handling, and its `onRegistered` hook installs the two kernel ports the module owns. `index.ts` is the barrel, and the only surface sibling modules may import.
- **Apps and config**: `config.ts` and `apps.ts` define the translation "apps" (keyspaces) this deployment serves. Entries are identified by (language, app, key). Exactly one app is `backend`, and the rest are `frontend`.
- **Data layer**: `model.ts` holds the Mongoose schemas for languages, per-key entries and per-entity translations. `repository.ts` holds the queries and enforces that every write to `localeentries` bumps the language's `revision` in the same transaction. `factories.ts` has fixture builders for tests and seeds.
- **HTTP layer**: `routes.ts` mounts the `/locales` router. Public GETs serve dictionaries. Admin-gated writes invalidate the Redis cache by tag. `controllers/` holds thin adapters, one per flow:
  - language reads, create, update and delete
  - activate and deactivate
  - entry reads and CRUD
  - bulk entry PUT and PATCH
  - entity-translation GET, PUT and PATCH
  - `presenters.ts` converts entry documents to the wire shape.
- **Services**: `services/index.ts` exposes everything as `localeService`, the only name controllers and `module.ts` import from the folder. The per-flow files are:
  - `languages.ts`
  - `entries.ts`
  - `messages.ts`
  - `translations.ts`
  - `capabilities.ts` builds the manifest by merging static and dynamic languages.
  - `actions.ts` computes what a caller may do to a language.
  - `keys.ts` holds the key rules.
  - `overlay.ts` triggers the overlay refresh after writes.
  - `translatables.ts` holds the entityType-to-target lookup.
- **Contracts and policy**: `openapi.yaml` is the module's API contract. `authorization.yaml` defines the `Locale` rules and rule sets. `authorization-roles.yaml` maps them to roles, and is merged into `shared/rules/authorization-roles.generated.yaml` by `npm run regenerate`. `audit.ts` declares the audit actions, which are the only history because reads are not audited.
- **Tests**: `tests/contract/` checks the HTTP API against the spec, including that the two language tiers stay distinct.

## How it connects

- **`src/infrastructure/`**: the overlay that `t()` reads is rebuilt by `@infrastructure/i18n`, and `services/overlay.ts` triggers that refresh after writes. The Express controllers and routes sit on `src/infrastructure/http/`.
- **`shared/`**: the role grants in `authorization-roles.yaml` are merged into `shared/rules/authorization-roles.generated.yaml`.
- **`src/modules/notes/`**: the contract tests use the `note` entity type for the translation endpoints. `locales` cannot import `src/modules/*`, so the `translatables` lookup is built in `module.ts`'s `onRegistered` from the enabled modules and passed into `services/translatables.ts`.
- **Other modules**: they may import only `index.ts`, which exposes the service API and model types.

## Where to start

- `module.ts`: shows how the module is assembled (routes, config, kernel ports, translatables) and explains the two-tier design in its header.
- `services/index.ts`: lists every operation the module offers. From there, follow into `services/entries.ts` or `services/languages.ts` and the matching controller.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_locales["src/modules/locales/"]
    m_scenarios["scenarios/<br/>36 files"]
    m_shared["shared/<br/>26 files"]
    m_src["src/<br/>64 files"]
    m_src_infrastructure["src/infrastructure/<br/>94 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_modules_notes["src/modules/notes/<br/>53 files"]
    m_src_modules_locales --- m_scenarios
    m_src_modules_locales --- m_shared
    m_src_modules_locales --- m_src
    m_src_modules_locales --- m_src_infrastructure
    m_src_modules_locales --- m_src_infrastructure_adapters
    m_src_modules_locales --- m_src_infrastructure_http
    m_src_modules_locales --- m_src_modules_notes
    style m_src_modules_locales stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_shared|shared/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_modules_notes|src/modules/notes/]]

## Files
- `src/modules/locales/apps.ts` — Defines which "apps" (translation keyspaces) this deployment serves. An app is one consumer of the translation service, and entries are identified by (language, app, key), so two apps can share a key with unrelated strings. The set of app ids comes from configuration, not data. This stops an admin or an import typo from creating a keyspace nobody serves. Exactly one app is the `backend`, and all others are `frontend`.
- `src/modules/locales/audit.ts` — Declares the audit action strings the locales module emits. Each action is a write that changes what users read. Reads are deliberately not audited, so these rows are the only history. The actions are registered by type augmentation rather than a shared enum (the rationale is in `src/modules/account/audit.ts`).
- `src/modules/locales/authorization-roles.yaml` — Declares which authorization grants the locales module gives to each role and audience. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. Background is in `docs/understand/authorization-model.md`.
- `src/modules/locales/authorization.yaml` — Declares the permission model for the `locales` module. It defines the individual authorization rules (action on the `Locale` subject) and groups them into named sets that can be assigned together.
- `src/modules/locales/config.ts` — Defines the locales module's configuration slice: which translation apps this deployment holds words for. The values are not read directly from this file; they are read through `./apps.ts`.
- `src/modules/locales/controllers/delete-locale-entry.ts` — Express controller for `DELETE /locales/:locale/apps/:app/entries/:entryId` (admin). It is a thin HTTP adapter over `localeService.removeEntry`: it removes one key from one language only, leaving other languages' rows for that key intact. It responds with no body; the removed key is recorded in the audit trail instead.
- `src/modules/locales/controllers/delete-locale.ts` — Controller for `DELETE /locales/:locale` (admin). It is a thin HTTP adapter over `localeService.removeLanguage`, which removes a language and every string translated into it. On success it returns an empty 204 response.
- `src/modules/locales/controllers/get-entity-translations.ts` — Express controller for `GET /locales/translations/:entityType/:id` (admin). It is a thin HTTP adapter over `localeService.getEntityTranslations`, returning every locale the given entity has a translation row for in a single response.
- `src/modules/locales/controllers/get-locale-apps.ts` — Express controller for `GET /locales/apps`. It is a thin HTTP adapter that returns every app this deployment holds words for, delegating the lookup to `localeService.listApps()` so the data source can change without the controller knowing. The response is public, cacheable, and identical for every caller (no user data).
- `src/modules/locales/controllers/get-locale-entries.ts` — Express controllers for the admin read endpoints over a language's dictionary entries: the flat paginated lists (`GET /locales/:locale/entries` and `GET /locales/:locale/apps/:app/entries`) and the single-entry read. They are thin HTTP adapters over `localeService`: validate input, call the service, and shape the response.
- `src/modules/locales/controllers/get-locale-messages.ts` — Express controller for `GET /locales/:locale/messages`. It is a thin HTTP adapter over `localeService.readMessages`. It returns the client's dictionary for one language, nested to match `GET /locales/:locale`. The endpoint is public and cacheable.
- `src/modules/locales/controllers/get-locales.ts` — Express controllers for the read side of the locales API: the manifest of languages (`GET /locales`), a single language row (`GET /locales/:locale`), and this API's own filesystem-backed message dictionary for one language (`GET /locales/:locale/dictionary`).
- `src/modules/locales/controllers/post-locale-activation.ts` — Express controllers for `POST /locales/:locale/activate` and `POST /locales/:locale/deactivate`, the admin action endpoints that switch a language on or off. The controllers are thin. Refusals, cache clearing, overlay refresh and the audit row all live in the locale service. These handlers only run the service call and map the result to a response.
- `src/modules/locales/controllers/post-locale-entry.ts` — Express controller for `POST /locales/:locale/apps/:app/entries` (admin). It adds a single key to an app's locale dictionary: validates the body, delegates creation to the locale service, and replies with a `201 Created` response for the new entry.
- `src/modules/locales/controllers/post-locale.ts` — Express controller for the admin-only `POST /locales` endpoint, which registers a new language in the dynamic tier. A newly registered language that is switched on can be served immediately: later requests are negotiated against the updated list, and translated text and search follow. The API's own messages fall back to the default language until a dictionary file is deployed for it. Editing and deletion live in `./update-locale.ts` and `./delete-locale.ts`.
- `src/modules/locales/controllers/put-locale-entry.ts` — Express controller for `PUT /locales/:locale/apps/:app/entries/:entryId` (admin). It edits the value of a single locale entry. The app is a path segment, so a PUT replaces exactly what the GET on the same URI lists.
- `src/modules/locales/controllers/update-entity-translations.ts` — Thin Express HTTP adapters for `PUT` and `PATCH /locales/translations/:entityType/:id` (both admin). They validate the request, apply an `If-Match` precondition, call the locale service, and return the entity's updated translations. PUT replaces the whole set (a stored locale the body doesn't name is deleted, and fields a sent locale omits are cleared). PATCH merges per RFC 7396 (an object merges field by field, `null` deletes, an absent key is left alone). It mirrors the replace/merge split used by `update-locale-entries.ts`.
- `src/modules/locales/controllers/update-locale-entries.ts` — Express controllers for the two bulk imports of an app's locale entries. PUT replaces the whole set (unsent keys are deleted); PATCH merges (unsent keys are untouched, `null` deletes). They are separate methods rather than one route with a flag, so a mis-set boolean can't silently empty a dictionary.
- `src/modules/locales/controllers/update-locale.ts` — Defines the HTTP controllers for `PUT /locales/:locale` (full replace) and `PATCH /locales/:locale` (partial merge). Both are produced by the shared `createUpdateController` factory. The locale tag identifies the dictionary that every entry references, so it is read only from the URL path and never from the request body.
- `src/modules/locales/factories.ts` — Test/seed fixture builders for the locales module. It provides two factories, one for a language row and one for a translated-entry row. Both pin an `_id`, because `insertIfAbsent`/`upsertById` key their idempotency on it. Fields a factory doesn't set fall through to the schema `default:` values in `./model`, so seeded data reflects the schema rather than the factory's own guesses.
- `src/modules/locales/index.ts` — Public barrel for the `locales` module. It is the only surface that sibling modules may import. It re-exports the module's service API and its model types, and nothing else.
- `src/modules/locales/model.ts` — Defines the Mongoose schemas, document/model types and small normalization helpers for the three collections behind the OVERRIDE tier of the i18n system: registered languages, per-key dictionary entries, and per-entity translations. These are runtime edits only. Nothing on the request path awaits them. `t()` reads them through an overlay that `@infrastructure/i18n` rebuilds at boot, on a timer, and after a write. If Mongo is down or a key is malformed, the overlay goes stale, but requests still resolve their own copy.
- `src/modules/locales/module.ts` — Module manifest for the `locales` module. It declares the module's routes, config slice, own message files and personal-data handling. Its `onRegistered` hook also installs the two kernel ports this module owns. Per the header comment, deployed dictionary files and runtime override rows are two tiers that never merge, and neither is awaited on the request path. A database outage therefore only leaves the overlay stale.
- `src/modules/locales/openapi.yaml` — OpenAPI 3.1.0 module contract (v0.1.0) for the `locales` module. It declares the module's error codes, its `Locales` tag, and the HTTP paths for supported languages and translations. The long header comments document the design: two translation tiers, "apps", and the `messages` vs `entries` naming.
- `src/modules/locales/presenters.ts` — Converts a locale entry document into its wire shape (`LocaleEntry`) for single-document write responses. Stored documents are typed as stored, not as the API contract promises, so this presenter centralizes the conversion instead of scattering casts.
- `src/modules/locales/repository.ts` — Holds the queries for the two locale collections: languages (`locales`) and their translation entries (`localeentries`). It also enforces one invariant. Every write to `localeentries` goes through a function here that bumps the language's `revision` in the same transaction. Clients use `revision` to know when to re-download. It is also the `If-Match` fence for imports, so a row written before its bump would let a stale import through.
- `src/modules/locales/routes.ts` — Express router for locale discovery and translation administration, mounted at `/locales`. Public GET reads let unauthenticated clients fetch dictionaries. All writes are admin-gated and invalidate the shared Redis cache by tag.
- `src/modules/locales/services/actions.ts` — Decides what a caller may do to a language, in one place, so no client re-derives the rules. It combines the state half (is the language active, is it the fallback locale) with the caller half (which of the two keys `update:Locale` and `delete:Locale` they hold) in `languageActions`. The presenter only maps the finished block.
- `src/modules/locales/services/capabilities.ts` — Builds the locale "manifest": which languages this deployment offers and what each can do. It merges two tiers, static languages (deployed dictionary files) and dynamic languages (rows registered in the database), into one sorted list without treating them as the same capability. It also provides the read and write-answer helpers that return this representation.
- `src/modules/locales/services/entries.ts` — Service layer for locale entries: the translated key/value rows of one language, scoped to one app. It handles paged reads, single-entry CRUD and bulk import. Every write is narrowed to a single app, because a key is unique only within one app's keyspace and collisions only matter inside the tree they share. It returns `ResponseSuccess`/`ResponseReject` objects rather than throwing.
- `src/modules/locales/services/index.ts` — Barrel for the locale service layer. It gathers the functions from the per-flow files in `services/` and exposes them as one object, `localeService`. That object is the only name that controllers, `module.ts` and tests import from the services folder. The header comments say nothing here is awaited by `t()` or the locale middleware. The overrides these functions write reach `t()` only through an overlay that is rebuilt off the request path.
- `src/modules/locales/services/keys.ts` — Holds the key rules for translation keys: everything that decides whether a dotted key can be stored and rendered. It is internal to `services/` and shared by `entries.ts` and `messages.ts`, with no single owner. It is pure and database-free. Its rules return a rejection rather than a verdict, so they stay in `services/`.
- `src/modules/locales/services/languages.ts` — Service functions for the language rows of the locales module: registering a language, editing its display fields, switching it on or off, and deleting it with everything translated into it. It also hosts the shared rules other services reuse: the standard "language not found" rejection and the refusal of unknown apps on writes (which would otherwise store invisible copy).
- `src/modules/locales/services/messages.ts` — Provides the two reads that serve stored translation copy: the overrides a frontend client downloads for one language, and the overrides the API itself overlays on its built-in i18n. Both turn flat repository rows into nested message trees via `buildMessageTree`. They differ in which app's keyspace they may serve: frontend apps only for clients, the backend app only for the API.
- `src/modules/locales/services/overlay.ts` — Small helper module that triggers a refresh of the database-backed locale overlay after writes that may have changed it. Both `entries.ts` and `languages.ts` route their write paths through it, so a new write path gets the refresh by construction instead of its controller having to remember it.
- `src/modules/locales/services/translatables.ts` — Holds the `translatables` registry as seen by the `locales` module: a lookup from `entityType` to its `TranslatableTarget`. The module never builds it. `locales` cannot import `src/modules/*`, so the module's `onRegistered` hook builds the lookup with `resolveTranslatables(modules)` once all enabled modules are known and passes it in here.
- `src/modules/locales/services/translations.ts` — The translator's entry point for an entity's non-default-language text. It reads every locale an entity has and validates and applies PATCH/PUT writes. It is generic over whatever the `translatables` registry declares. It never writes the entity's own collection except to stamp it edited, because the entity's own text is the default language and only the other languages are stored as rows.
- `src/modules/locales/tests/contract/api.contract.test.ts` — Contract tests for the `/locales` HTTP API, covering both tiers of language support: statically deployed languages (files the API can answer in) and database-registered languages (dictionaries a client may download). The manifest's shape is all `openapi.yaml` can pin, since deployed languages are runtime state. These tests exist so a change that collapses the two tiers fails here instead of in a client.
- `src/modules/locales/tests/contract/support.ts` — Shared setup helper for the locales contract test suites. It registers a language through the real `POST /locales` route, so tests can start from an existing locale without duplicating request code.
- `src/modules/locales/tests/contract/translations-core.contract.test.ts` — Contract tests for the `/locales/translations/:entityType/:id` endpoints, using the `note` entity type. They check the "translation door" (GET, PATCH, PUT) for status codes and response shapes that match the spec.
- `src/modules/locales/tests/factories.ts` — Test-database locale factories. The builder (`makeLocale`) lives one level up, in the module's `factories.ts`. This file only persists what that builder returns, through the real locale repository.
- `src/modules/locales/tests/integration/blank-tag.test.ts` — Integration test that guards against a hang on a blank `{locale}` path parameter. A `PATCH /locales/%20` (whitespace-only, which trims to `''`) must return the ordinary 404, because the normalized tag is an id that matches no language.
- `src/modules/locales/tests/integration/language-switch-cache.test.ts` — Integration test verifying that deactivating or reactivating a language propagates to the cached responses an anonymous reader would see next: the language manifest (`GET /locales`) and the language's dictionary (`GET /locales/:tag/messages`). It asserts that the cached response itself disappears (via the `Cache-Status` header), not merely that an invalidation function was called.
- `src/modules/locales/tests/integration/locale-cache-invalidation.test.ts` — End-to-end integration test that an admin write in the locales module reaches the next anonymous reader. The public dictionary and manifest are cached for an hour. The cache tag a read stores under and the tag a write clears are declared separately, and nothing type-checks them against each other. This test fails if they drift apart. It asserts that the cached response disappears, not merely that an invalidate function was called.
- `src/modules/locales/tests/integration/manifest-visibility.test.ts` — Integration test that checks how `GET /locales` reports a language that has a deployed dictionary file but is switched off in the database. Such a language is always among the supported ones, and the scoped read that drops a switched-off row wasn't enough. The file-backed language came back as `active: true`. The test pins the fixed behavior: every caller sees it as `active: false`, so a client that bundles the language itself can stop offering it. The module doc also notes that a sitemap, on a tier that has one, lists only active languages and so leaves it out.
- `src/modules/locales/tests/integration/model.test.ts` — Integration tests for the two locale Mongoose models (language and locale entry). They check that neither collection leaks `_id`/`__v` on either response path (hydrated `toJSON` and the `.lean()` search path), and that schema defaults, tag normalization, and the derived `baseLanguage` field behave as the schema defines them rather than as a fixture claims.
- `src/modules/locales/tests/integration/repository.test.ts` — Runs the locales module's write paths against a real Mongo database. The header calls these unit tests in this repo's sense (no HTTP, no auth). They need a real database because an in-memory fake would satisfy these properties by construction. The properties are: the revision counter moving with a write, a cascade spanning two collections, and an import's effect on rows it was not given.
- `src/modules/locales/tests/integration/translations-core.test.ts` — Integration test suite for the locales service's translator-facing API, `getEntityTranslations` and `updateEntityTranslations`. It runs against a real database using the `note` entity as the registered translatable target. Mongo is needed for the registry lookup, the `locales` collection check, the entity's own text read (for the source digest a row is stamped with) and the default-language handling.
- `src/modules/locales/tests/integration/update-audit.test.ts` — Integration tests that pin down what the locale module writes to the audit trail. A language's display fields are recorded by value (old and new). An entry's text is never recorded. For entries, the key and the fact that `value` changed are enough, because the trail is not meant to be a second copy of the dictionary.
- `src/modules/locales/tests/unit/apps.fixture.ts` — A tiny test fixture that supplies the two app ids the locales test suite writes rows under: the demo backend and frontend apps. The values are read from the app registry instead of being hard-coded, so tests can't drift from what the service accepts.
- `src/modules/locales/tests/unit/apps.test.ts` — Unit tests for the locale app registry in `src/modules/locales/apps.ts`. They check that the registry is built from environment configuration, with a demo backend/frontend pair as the default. The registry's readers are lazy, so each case sets the environment and then reads.
- `src/modules/locales/tests/unit/routes.test.ts` — Unit tests that pin down the locales router's route table: which endpoints are mounted and in what order, who may call them, and how each is cached or invalidated. The file's header says it asserts two deliberate choices so that "fixing" either one fails loudly. Reads are public, because a client that couldn't reach the API is the one that needs a dictionary. Every admin route declares its own guards, with no router-level gate, because public reads must be declared first.
- `src/modules/locales/tests/unit/schema-contract.test.ts` — Unit tests that pin the contracts of the locale Mongoose schemas (`localeSchema`, `localeEntrySchema`) and the `deriveBaseLanguage` helper. They guard the two unique indexes that make the translation tier addressable (`locales_tag` and `localeEntries_locale_app_key`, which lets a merge be an upsert) and the tag normalisation that keeps those indexes from being bypassed by case variants like `EN-gb` vs `en-GB`.
- `src/modules/locales/tests/unit/service.test.ts` — Unit tests for the pure half of `localeService`: the message-tree builder, the key-collision rules and the manifest merge. These decisions fail silently when wrong (a dropped key, a language claiming a capability it lacks), so they are asserted directly without touching the database. The write paths that call them are covered elsewhere: Mongo-backed in `repository.test.ts` and over HTTP in the contract suite.
- `src/modules/locales/tests/unit/translations.test.ts` — Unit tests for `deriveSourceDigest`, the pure part of the translation write path. Anything that touches the `locales`/`translations` collections or the registry is deliberately left out. It is covered by the module's Mongo-driven integration suite, which uses a product as the translatable entity.

---
[[target-repo_INDEX|← target-repo index]]
