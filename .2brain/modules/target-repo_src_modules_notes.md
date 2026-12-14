---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/modules/notes/
files: 52
updated: 2026-12-14T09:40:53.739510+00:00
---

# src/modules/notes/

## Purpose

The `notes` module is a small, complete, standalone reference domain: a user-owned `Note` with a draft → published → archived lifecycle, a cover image, and a public read for published notes. It is documented as the template to copy when starting a new domain and as the anchor of the core tests. It depends on no module and no module depends on it. Each optional capability (upload, sitemap, webhooks, analytics, personal data, and so on) is one manifest entry plus its own files and can be deleted independently.

## Key parts

- **Manifest and public surface**
  - `module.ts` declares everything the module asks the app to do: routes, config, rate limits, webhook events, sitemap, image writeback, translations, personal data and locales.
  - `index.ts` is the only barrel siblings may import from. It exports the note service, domain rules, the publish event and the model types.
- **HTTP layer**
  - `routes.ts` is the route table. One open route (`GET /notes/:id`) sits above a single `router.use(getAuth, isAuth)`, and everything below it requires sign-in. Each route is wired to its permission, caching, rate-limit, upload or idempotency middleware.
  - `controllers/` holds thin controllers: create, read-one, search (`GET /notes` and `POST /notes/search`), update (PUT/PATCH), hand-written delete, the publish/archive/unarchive actions, and the cover upload.
- **Domain rules**
  - `domain/lifecycle.ts` holds the pure, I/O-free status table, which is checked at load by the generic `defineLifecycle`. It also holds the `publishedAt` stamping and body-length checks, re-exported through `domain/index.ts`.
- **Services**
  - `services/crud.ts` handles create, read, search, edit and delete.
  - `services/transition.ts` handles status changes. It uses conditional updates so only one of two racing requests wins, and it fires audit, outbox and analytics side effects only for the winner.
  - `services/cover.ts` applies an uploaded cover and deletes the one it replaced.
  - `services/actions.ts` computes per-row `actions` for the caller.
  - `services/present.ts` and `presenter.ts` shape documents into the contract's `Note` wire form.
  - `services/personal-data.ts` provides account export and erasure.
  - `services/index.ts` bundles these into `noteService`.
- **Persistence**
  - `model.ts` is the Mongoose schema and the wire-shape serialization transform.
  - `repository.ts` is the only data-access point. It builds on the shared CRUD/search factory and adds scoped lookup, erasure, conditional status moves, writebacks and sitemap queries.
  - `factories.ts` provides test and seed fixtures. It is deliberately kept out of the barrel because it bypasses service rules.
- **Declarative contracts and rules**
  - `openapi.yaml` is the module's OpenAPI 3.1 contract.
  - `asyncapi.domain-events.yaml` and `asyncapi.webhooks.yaml` are fragments for the `note.published` event. They are merged into the shared contracts.
  - `authorization.yaml` and `authorization-roles.yaml` define the `Note` rules, rule sets and role grants.
  - `rules.yaml` and `rules.schema.ts` hold the audit-action and analytics-event names as data. `npm run regenerate` turns them into TypeScript.
  - `frontend-links.yaml` declares the public note page link.
- **Cross-cutting declarations**
  - `config.ts` has the typed env settings (max body length).
  - `rate-limits.ts` limits note creation per account.
  - `metrics.ts` is the notes-created Prometheus counter.
  - `audit.ts` and `analytics.ts` register event names into the app-wide unions.
  - `events.ts` defines the `note.published` event constant.
  - `sitemap.ts` lists published notes only.
  - `probes.ts` holds the extra API-client probe requests.
- **Tests**
  - `tests/contract/api.contract.test.ts` exercises every route against `openapi.yaml`. Other test files exist, but only the contract test is described here.

## How it connects

- **`src/kernel/`**: services ask the kernel which authorization keys the caller holds, and those keys are compiled into queries, so a row the caller may not touch is treated as not found. The kernel's generic `defineLifecycle` primitive checks the lifecycle table.
- **`src/infrastructure/`**: the module uses shared factories and infrastructure for HTTP, persistence, config, observability and adapters. These cover the item, update, search and delete controller factories, the repository factory, `buildRateLimiter`, the metrics registry, and the analytics port. The exact sub-module split is not shown in the file summaries.
- **`shared/contracts/` and `shared/rules/`**: the AsyncAPI fragments merge into `shared/contracts/asyncapi.domain-events.yaml`. The role grants merge into `shared/rules/authorization-roles.generated.yaml`. `npm run regenerate` writes the generated rules code from `rules.yaml`.
- **`scripts/contracts/`**: `probes.ts` follows the probe definition owned by `scripts/contracts/client-collections-bundle.ts`. See also `scripts/contracts/fragments.ts`.
- **`account` and `users`**: they reach the module's personal-data export and erasure through the manifest's `personalData`, without importing `notes`.

## Where to start

- `module.ts`: the manifest shows every capability the module wires in and points to the files behind each.
- `routes.ts`, then `services/index.ts`: these trace a request from endpoint to service. The lifecycle rules are in `domain/lifecycle.ts`.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_notes["src/modules/notes/"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_shared_contracts["shared/contracts/<br/>10 files"]
    m_shared_rules["shared/rules/<br/>27 files"]
    m_src["src/<br/>21 files"]
    m_src_infrastructure["src/infrastructure/<br/>22 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>19 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes --- m_scenarios
    m_src_modules_notes --- m_scripts_contracts
    m_src_modules_notes --- m_shared_contracts
    m_src_modules_notes --- m_shared_rules
    m_src_modules_notes --- m_src
    m_src_modules_notes --- m_src_infrastructure
    m_src_modules_notes --- m_src_infrastructure_adapters
    m_src_modules_notes --- m_src_infrastructure_config
    m_src_modules_notes --- m_src_infrastructure_http
    m_src_modules_notes --- m_src_infrastructure_observability
    m_src_modules_notes --- m_src_infrastructure_persistence
    m_src_modules_notes --- m_src_infrastructure_runtime
    m_src_modules_notes --- m_src_kernel
    style m_src_modules_notes stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts_contracts|scripts/contracts/]] · [[target-repo_shared_contracts|shared/contracts/]] · [[target-repo_shared_rules|shared/rules/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_config|src/infrastructure/config/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_infrastructure_observability|src/infrastructure/observability/]] · [[target-repo_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[target-repo_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[target-repo_src_kernel|src/kernel/]]

## Files
- `src/modules/notes/analytics.ts` — Declares the analytics event names the `notes` module fires and registers them with the analytics port's app-wide event-name union. The union grows with whichever modules are enabled. Per the file header, this module fires one event, `note_published`, when a publish lands. The header also says to delete the file if the module reports nothing to analytics, and to drop the `emitAnalyticsEvent` call along with it.
- `src/modules/notes/asyncapi.domain-events.yaml` — An AsyncAPI fragment (not a standalone document) declaring the domain events the note module emits. Per its header comment, it is merged into the `domain-events` section of `shared/contracts/asyncapi.domain-events.yaml` and is backend-only.
- `src/modules/notes/asyncapi.webhooks.yaml` — AsyncAPI fragment declaring the notes module's single webhook event, `note.published`. It is not a standalone document: it references `#/servers/subscriberEndpoint` and `#/components/schemas/WebhookHeaders`, which are declared elsewhere in the contract and not in this file. Because it lives inside the module, the event leaves the contract if the module is deleted.
- `src/modules/notes/audit.ts` — Declares the audit actions emitted by the notes module (create, update, status change, delete and cover change of a note, as listed in `rules.yaml`). It registers them into the app-wide audit action union by TypeScript module augmentation, so the union grows only with the modules that are enabled.
- `src/modules/notes/authorization-roles.yaml` — Declares which authorization entries (grants) each role or audience holds from the notes module. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` by `npm run regenerate`. The file's header points to `docs/understand/authorization-model.md` for the broader model.
- `src/modules/notes/authorization.yaml` — Declares the authorization rules and rule sets for the `notes` module. It defines which actions can be performed on the `Note` subject and bundles those rules into named sets. Per the file's own comment, the rules and sets leave with the module if the file is deleted.
- `src/modules/notes/config.ts` — Declares the environment variables the notes module reads, in one place, typed and validated at boot. Following the project convention noted in the file, no other file reads `process.env`. Here the only setting is the maximum length of a note body.
- `src/modules/notes/controllers/delete-note.ts` — Hand-written Express controller for `DELETE /notes/:id`. It permanently removes a note. The shared delete factory only serves the soft/hard delete triplet, and the notes module has no soft-delete tier, so this controller is written by hand.
- `src/modules/notes/controllers/get-note.ts` — Defines the read-one controller for `GET /notes/:id`. It is a single call to the shared item controller factory, which handles the 404 response (an unknown id and a malformed id get the same answer). The route sits above the auth gate because a published note is open to anyone.
- `src/modules/notes/controllers/get-notes.ts` — Controller for the notes search endpoints: `GET /notes` and `POST /notes/search`. It is thin wiring that decodes the request, calls the notes service, and shapes the response. Both endpoints are the same search, written in query-string and JSON-body (DTO) forms, and both are built on the shared search-controller factory.
- `src/modules/notes/controllers/post-note-event.ts` — Defines the three note lifecycle action controllers: `POST /notes/:id/publish`, `/archive` and `/unarchive`. The controllers are thin. Each one validates the id, calls the matching `noteService` function, and sends the response. The rules about which transitions are allowed live in the service. The three endpoints differ only in which service function they call, so one factory builds all of them.
- `src/modules/notes/controllers/post-note.ts` — Express controller for `POST /notes`. It validates the request body, asks the note service to create a draft owned by the caller, and replies `201 Created` with a `Location` header. It is the "create controller" instance of the module-wide pattern described in `docs/understand/request-flow.md`.
- `src/modules/notes/controllers/put-note-cover.ts` — Express controller for `PUT /notes/:id/cover`. It reads the image that the upload middleware left on the request and passes it to the note service to replace the note's cover. It is the module's upload-controller template. The file's header says to delete it, along with `src/modules/notes/services/cover.ts`, the route and the contract path, if the module has no upload.
- `src/modules/notes/controllers/update-note.ts` — Defines the HTTP controllers for `PUT /notes/:id` (replace) and `PATCH /notes/:id` (merge). Both are produced by the shared update controller factory, which handles the id check, `If-Match` and the `ETag`. This file supplies only the note-specific parts: the two body schemas and the service call.
- `src/modules/notes/domain/index.ts` — Barrel file for the notes module's domain layer. The domain layer holds pure rules only. Lint guarantees it is free of Express, Mongoose and every tier. This file re-exports the status lifecycle and the two small facts that hang off it (published state and body length), so the rest of the module imports from `domain` instead of reaching into `lifecycle.ts`.
- `src/modules/notes/domain/lifecycle.ts` — Pure, I/O-free rules for a note's life: statuses draft, published and archived, the events that move between them, what actions a caller may take, and two small facts (when to stamp `publishedAt`, body-length check). The transition graph is declared once here as a table and fed to the generic `defineLifecycle` primitive, which checks it at load.
- `src/modules/notes/events.ts` — Declares the domain events the notes module emits. Currently it defines only the `note.published` event name as a typed constant. The event itself is specified in `./asyncapi.domain-events.yaml`, and it is also exposed as a public webhook through `module.ts`'s `publicEvents`. The file is a template-style example. Its header says to delete it if the module announces nothing to the rest of the app.
- `src/modules/notes/factories.ts` — Test and seed fixture builder for the notes module. It produces a single draft note with every field defaulted, so callers only specify what matters to their case. It is reachable at `@modules/notes/factories` and deliberately kept out of the module barrel, because it writes rows directly and bypasses the rules a service enforces.
- `src/modules/notes/frontend-links.yaml` — Declares frontend link (route) templates for the notes module. It currently defines a single link, for the public page of a published note.
- `src/modules/notes/index.ts` — Public barrel of the `notes` module. It is the only surface sibling modules may import from, and it re-exports the note service, its domain rules, and the publish event, plus the model's types.
- `src/modules/notes/metrics.ts` — Declares the Prometheus counters owned by the notes module and registers them on the shared metrics registry. Currently it holds a single counter that tracks how many notes have been created, which is used as a signal of whether the module is being used at all.
- `src/modules/notes/model.ts` — Defines the Mongoose schema, model and document types for a note (owner, status, optional cover images) and the wire-shape serialization transform shared by the repository and presenter. It is the notes module's single collection definition.
- `src/modules/notes/module.ts` — The `notes` module's manifest: a single default-exported object declaring everything the module asks the application to do for it (routes, config, rate limits, webhook events, sitemap, image writeback, translations, personal data, locales). It is documented as the template to copy when starting a new domain, and as the anchor of the core tests. Each optional capability is one manifest entry plus its own files and can be removed independently.
- `src/modules/notes/openapi.yaml` — OpenAPI 3.1 contract for the `notes` module (version `0.1.0`). Notes is described as the small, complete, standalone reference domain to copy when starting a new module, and the anchor of the core tests. It depends on no module and no module depends on it. The file declares the module's paths, error codes, schemas and its contribution to the account data export.
- `src/modules/notes/presenter.ts` — Converts stored note data into the wire-shape `Note` declared by `openapi.yaml`, so every read and write returns the same thing. The only field a document cannot supply is `actions`. The caller's service decides it and passes it in; this file never computes it.
- `src/modules/notes/probes.ts` — Declares the notes module's probe collection: requests the OpenAPI contract cannot describe, which the generated API client collection runs as probes. The definition of a probe is owned by `scripts/contracts/client-collections-bundle.ts`. The file is marked for deletion once every refusal the module has is reachable from its contract. See `scripts/contracts/fragments.ts`.
- `src/modules/notes/rate-limits.ts` — Declares the notes module's rate-limit budgets as data and turns them into Express middleware using the shared `buildRateLimiter`. Currently it defines a single budget: a per-account limit on creating notes.
- `src/modules/notes/repository.ts` — The single data-access point for the notes collection. It builds the standard CRUD and search repository from the shared factory, then adds the operations only notes need: scoped lookup, per-user erasure, conditional status moves, translatable-column and image writebacks, and sitemap queries. Per the module header, nothing outside the module imports it; the services are the door.
- `src/modules/notes/routes.ts` — The route table for the notes module. It builds an Express `Router` and wires each note endpoint to its permission check, caching, rate-limit, upload or idempotency middleware, and controller. Which routes are public and which require sign-in is decided by position: the one open route sits above a single `router.use(getAuth, isAuth)`, and everything below it is signed-in.
- `src/modules/notes/rules.schema.ts` — Defines the schema of the notes module's `rules.yaml` (audit action names and analytics event names, kept as data so the PHP twin can copy them) and the spec for what `npm run regenerate` writes from it. It is the notes module's instance of the shared-rules layout.
- `src/modules/notes/rules.yaml` — Declares the note module's audit-action and analytics-event names as a YAML list. It is not read at runtime. According to its header comment, `npm run regenerate` generates a TypeScript module from it, so the strings can type the app-wide `AuditActionMap` / `AnalyticsEventMap` unions (a runtime-loaded list would widen to `string`).
- `src/modules/notes/services/actions.ts` — Computes, on the server, what a caller may do to each note row, so clients don't re-derive it. It asks the kernel which of the keys stated in `authorization.yaml` (`update`, `delete`, own rows or all) the caller holds per row, then lets the domain layer add the lifecycle's moves. The module doc notes it can be deleted if the module has nothing a client must grey out per row.
- `src/modules/notes/services/cover.ts` — Service for a note's cover image. It applies the output of the upload middleware to a note, hands a still-pending image to the digest pipeline, and deletes the cover it replaced. The header marks it as the module's upload capability, to be deleted along with the controller, route, contract path and manifest entry if the module has no upload.
- `src/modules/notes/services/crud.ts` — The notes module's service for create, read, search, edit and delete. It applies domain rules, talks to the repository, translations, image store and audit, and returns contract-shaped responses. Status changes are not handled here; they belong to `./transition.ts`. Access control is not hand-written: each caller's keys are compiled into the query, so a row the caller may not touch is treated as not found.
- `src/modules/notes/services/index.ts` — The notes module's service layer entry point. It gathers the operations defined in sibling files (`crud.ts`, `cover.ts`, `transition.ts`) into a single `noteService` object. Controllers call this object, and the module barrel publishes it. Individual functions are not exported by name from here.
- `src/modules/notes/services/personal-data.ts` — Declares what the notes module holds about a person, for the account's two personal-data operations: export (collect) and erasure (erase). These are exposed on the module manifest as `personalData`, so `account` and `users` can call them without importing the notes module. Here the data is the notes an account owns and their cover images.
- `src/modules/notes/services/present.ts` — Turns a stored note document into the contract's `Note` wire shape. It offers two presentations: one for a signed-in caller, which includes what that caller may do to the note, and one for anyone (the public read), where no actions are allowed. It asks no other module anything.
- `src/modules/notes/services/transition.ts` — Implements the note lifecycle "doors": separate service functions that move a note between `draft`, `published` and `archived`. Each door checks the move against the domain, writes it with a conditional update so only one of two racing requests wins, and performs side effects (audit, outbox announcement, analytics) only for the winner.
- `src/modules/notes/sitemap.ts` — Defines the notes module's sitemap source: the list of public note pages that search engines may find. Only published notes are listed. Drafts and archived notes have no public page, so they are left out.
- `src/modules/notes/tests/contract/api.contract.test.ts` — Contract tests for the `/notes` module. Every route is exercised over HTTP and checked against `openapi.yaml`, so each declared response is actually reachable. Only one read is open (a published note is readable by anyone). Everything else is signed in with the admin key. Behavioural rules are left to the integration suite.
- `src/modules/notes/tests/factories.ts` — Test helpers for the notes module that touch the test database. The pure builder (`makeNote`) lives in `src/modules/notes/factories.ts`, which the demo seed is built from. This file only persists what that builder returns and adds small read/write helpers for assertions.
- `src/modules/notes/tests/integration/capabilities.test.ts` — Integration tests that prove the notes module's optional capabilities one by one against a real test database: setting a cover image, exporting and erasing personal data, and the two writes the `locales` (translation) port makes on the notes collection. The last describe block is cut off in the visible content, so its cases are not documented here.
- `src/modules/notes/tests/integration/service.test.ts` — Integration tests for `noteService` running against a real test database. They cover ownership-scoped reads and searches (own, any, or nothing), the status lifecycle on write, one-time `publishedAt` stamping, exactly-once publish announcements, and an environment-configured body-length ceiling.
- `src/modules/notes/tests/integration/sitemap.test.ts` — Integration tests for `notesSitemapSource`, the notes module's contribution to the sitemap. They check that only published notes are listed, each at its public page path, and that results are paginated in a stable order. Tests run against a real test database.
- `src/modules/notes/tests/spec-world.ts` — Declares what the `notes` module contributes to the shared "world" used by the test sweeps: a stored note that gets created for request paths that refer to one. The module's own header points to `docs/understand/modules-template.md`, which covers cleaning up by hand when a module is removed.
- `src/modules/notes/tests/unit/analytics.test.ts` — Unit test that pins the notes module's analytics event vocabulary. Event names are refactorable as constants, but the string values are what Umami keys its series on, so the test fixes them exactly. It also checks that the module's events are registered in the app-wide analytics type union.
- `src/modules/notes/tests/unit/domain.test.ts` — Database-free unit tests for the note lifecycle rules in the notes domain layer: which events (`publish`, `archive`, `unarchive`) each `NoteStatus` allows, the resulting status, when `publishedAt` is stamped, the body-length ceiling, and the per-note action map shown to a caller.
- `src/modules/notes/tests/unit/lifecycle.property.test.ts` — Property-based tests (fast-check) for the note lifecycle in `src/modules/notes/domain/lifecycle.ts`. The event table is private, so the tests check only what callers see, `canApply` and `noteActionsFor`. They pin the invariants a client relies on: an open event is always legal, no open event leaves the note's status unchanged, and a caller who may not edit is offered no events. The runs use a fixed seed, so a counterexample can be copied into an ordinary `it()`.
- `src/modules/notes/tests/unit/manifest.test.ts` — Unit tests for the notes module manifest (the default export of `module.ts`). They check what the manifest exposes to the application: its name and mount path, the public webhook projection, translatable fields, image targets, personal-data hooks, and rate limits. These are the pieces that the `account` and `users` modules call without importing the notes module directly.
- `src/modules/notes/tests/unit/routes.test.ts` — Unit test that pins the note router's route table. Everything below `router.use(getAuth, isAuth)` in `src/modules/notes/routes.ts` is signed-in purely by position, and a route typed in the wrong half looks fine either way. So the assertions are positional: they check which endpoints exist, their order, and which guards sit on each.
- `src/modules/notes/tests/unit/schema-contract.test.ts` — Unit test suite that pins down the contract of `noteSchema`: which fields are required, what values `status` may take and its starting value, that `publishedAt` has no default, which compound index exists for an owner's note list, and that timestamps are enabled. It inspects the schema definition directly rather than exercising stored documents.
- `src/modules/notes/title-rule.ts` — Defines the single validation/normalization rule for a note's title, so every entry point that accepts a title applies the same logic. The title is bounded as the API contract bounds it and trimmed first, so a whitespace-only title like `"   "` is rejected as a field-level 422 instead of being stored as a blank value.

---
[[target-repo_INDEX|← target-repo index]]
