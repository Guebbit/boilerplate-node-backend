---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/notes/
files: 53
updated: 2026-12-24T23:49:37.932340+00:00
---

# src/modules/notes/

## Purpose

The `notes` module is a small, complete reference module for a single domain: a note that has an owner and moves through a `draft`, `published` and `archived` life. It is meant to be copied when starting a new domain, and it anchors the core tests. It owns the HTTP API, persistence, lifecycle rules, and every optional capability a module can declare: audit, analytics, metrics, rate limits, webhooks, uploads, personal-data export and erasure, and sitemap. Each capability is one manifest entry plus its own files, and each can be deleted on its own.

## Key parts

- **Manifest and contracts**
  - `module.ts` and `module.yaml` declare what the module asks the app to do.
  - `openapi.yaml` is the HTTP contract.
  - `asyncapi.domain-events.yaml` and `asyncapi.webhooks.yaml` are fragments merged into the shared contracts. They define the `note.published` event and webhook, and they exist only while the module does.
  - `probes.ts` holds requests the OpenAPI contract cannot describe.
- **HTTP layer**
  - `routes.ts` is the route table. A single `router.use(getAuth, isAuthOrCredential)` splits it: routes above are public, routes below need sign-in.
  - `controllers/` has thin controllers: create, read-one, search (`GET` and `POST /notes/search`), update (`PUT` and `PATCH`), delete, the publish/archive/unarchive actions, and the cover upload. Most are built from shared factories.
  - `rate-limits.ts` declares the create budget and turns it into middleware.
- **Domain rules**
  - `domain/lifecycle.ts` is pure and I/O-free. It holds the status transition table, the allowed actions, when to stamp `publishedAt`, and the body-length check. `domain/index.ts` is its barrel.
- **Services**
  - `services/index.ts` assembles the `noteService` object that controllers call.
  - `services/crud.ts` covers create, read, search, update and delete.
  - `services/transition.ts` covers lifecycle moves. It uses conditional updates so only one of two racing requests wins, and only the winner produces audit, outbox and analytics side effects.
  - `services/cover.ts` handles the cover image.
  - `services/actions.ts` computes per-row permitted actions on the server.
  - `services/present.ts` and `presenter.ts` shape documents into the wire `Note`.
  - `services/personal-data.ts` provides account export and erasure.
- **Persistence**
  - `model.ts` defines the Mongoose schema, which is the module's only collection.
  - `repository.ts` is the only data-access point. Nothing outside the module imports it.
  - `factories.ts` builds test and seed fixtures. It is kept out of the barrel because it bypasses service rules.
- **Declarative rules and generated types**
  - `rules.yaml` and `rules.schema.ts` list audit action names and analytics event names. `npm run regenerate` turns them into generated types.
  - `audit.ts` and `analytics.ts` augment the app-wide audit and analytics unions.
  - `authorization.yaml` and `authorization-roles.yaml` declare rules, rule sets and role grants. The roles file is merged into `shared/rules/authorization-roles.generated.yaml`.
- **Cross-cutting declarations**
  - `config.ts` is the typed, validated env surface.
  - `metrics.ts` declares the Prometheus counter.
  - `events.ts` gives the domain event a typed constant.
  - `sitemap.ts` lists published notes only.
  - `frontend-links.yaml` names the frontend routes.
- **Public surface**
  - `index.ts` is the only barrel sibling modules may import from. It exports the note service, its domain rules, the publish event, and the model's types.

## How it connects

- **`shared/contracts/` and `scripts/contracts/`**: the AsyncAPI fragments are merged into the shared domain-events and webhooks documents by the contract bundler. `probes.ts` is defined against `scripts/contracts/client-collections-bundle.ts`, and `scripts/contracts/fragments.ts` is also referenced.
- **`src/kernel/`**: the kernel resolves the permission keys that `services/actions.ts` and the query scoping depend on. The domain layer uses a generic `defineLifecycle` primitive, and the audit and analytics unions are extended through module augmentation.
- **`src/infrastructure/`**: this is the platform the module plugs into. Routes and controllers use the shared HTTP factories and middleware. The repository is built from the shared persistence factory. Metrics register on the shared registry. `config.ts` is the module's validated env surface.
- **Other modules**: `notes` is standalone. It depends on no module, and no module depends on it. `account` and `users` reach its personal-data operations through the manifest's `personalData` entry, not by importing it.

## Where to start

- `module.ts`, for the full list of capabilities the module declares and the files behind each one.
- `routes.ts` and then `services/index.ts`, to follow a request from route through controller to service.
- `domain/lifecycle.ts`, to see the status rules.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_notes["src/modules/notes/"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_shared_contracts["shared/contracts/<br/>10 files"]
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

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scenarios|scenarios/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_shared_contracts|shared/contracts/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]]

## Files
- `src/modules/notes/analytics.ts` — Declares the analytics event names the `notes` module fires. It augments the analytics port's name map, so the app-wide event-name union grows when this module is enabled. The module doc says the one event here is `note_published`, fired when a publish lands. The file's own comment says to delete it if the module reports nothing to analytics, and to drop the `emitAnalyticsEvent` call too.
- `src/modules/notes/asyncapi.domain-events.yaml` — An AsyncAPI fragment (not a standalone document) declaring the domain events the note module emits. Per its header comment, it is merged into the `domain-events` section of `shared/contracts/asyncapi.domain-events.yaml` and is backend-only.
- `src/modules/notes/asyncapi.webhooks.yaml` — AsyncAPI fragment declaring the `notes` module's single outbound webhook event, `note.published`. It is not a standalone document: it refs `#/servers/subscriberEndpoint` and `#/components/schemas/WebhookHeaders`, which the main webhooks AsyncAPI document declares. The bundler merges it into the `webhooks` section only while the module exists, and `GET /webhooks/events` lists the event only while the module is registered. Deleting the module removes its events from the contract.
- `src/modules/notes/audit.ts` — Declares the audit actions the `notes` module emits. It adds them to the app-wide audit action union through TypeScript module augmentation, so the union only includes actions from modules that are enabled. The covered events are note create, update, status change, delete and cover change. They are listed in `rules.yaml`.
- `src/modules/notes/authorization-roles.yaml` — Declares which permission groups each role or audience holds from the notes module. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` by `npm run regenerate`. The authorization model is described in `docs/understand/authorization-model.md`.
- `src/modules/notes/authorization.yaml` — Declares the authorization rules and rule sets for the `notes` module. Each rule is an action on the `Note` subject, scoped to `tenant`. Sets bundle those rules under names that roles can reference. A header comment says that deleting this file with the module removes its rules and sets too.
- `src/modules/notes/config.ts` — Declares the environment variables the notes module reads, in one place, typed and validated at boot. Following the project convention noted in the file, no other file reads `process.env`. Here the only setting is the maximum length of a note body.
- `src/modules/notes/controllers/delete-note.ts` — Hand-written Express controller for `DELETE /notes/:id`. It permanently removes a note. The shared delete factory only serves the soft/hard delete triplet, and the notes module has no soft-delete tier, so this controller is written by hand.
- `src/modules/notes/controllers/get-note.ts` — Defines the read-one controller for `GET /notes/:id`. It is a single call to the shared item-controller factory, which owns the 404 behavior. An unknown id and a malformed one get the same response. The route sits above the auth gate because a published note is open to anyone.
- `src/modules/notes/controllers/get-notes.ts` — Controller for searching notes. A single search handles both `GET /notes` (query-string form) and `POST /notes/search` (JSON body form). It is a thin wrapper that wires the notes search schema and the notes service into the shared search-controller factory.
- `src/modules/notes/controllers/post-note-event.ts` — Defines the three note lifecycle action controllers: `POST /notes/:id/publish`, `/archive` and `/unarchive`. The controllers are thin. Each one validates the id, calls the matching `noteService` function, and sends the response. The rules about which transitions are allowed live in the service. The three endpoints differ only in which service function they call, so one factory builds all of them.
- `src/modules/notes/controllers/post-note.ts` — Controller for `POST /notes`. It validates the request body, calls the note service to create a draft owned by the caller, and replies `201 Created` with a `Location` header. It follows the standard create-controller pattern used across modules.
- `src/modules/notes/controllers/put-note-cover.ts` — Express controller for `PUT /notes/:id/cover`. It takes the image that the upload middleware left on the request and passes it to the note service to replace the note's cover. It is the module's example of an upload controller, and the file header says to delete it if the module has no upload.
- `src/modules/notes/controllers/update-note.ts` — Defines the HTTP controllers for `PUT /notes/:id` (replace) and `PATCH /notes/:id` (merge). Both are produced by the shared update controller factory, which handles the id check, `If-Match` and the `ETag`. This file supplies only the note-specific parts: the two body schemas and the service call.
- `src/modules/notes/domain/index.ts` — Barrel file for the notes module's domain layer. The domain layer holds pure rules only. Lint guarantees it is free of Express, Mongoose and every tier. This file re-exports the status lifecycle and the two small facts that hang off it (published state and body length), so the rest of the module imports from `domain` instead of reaching into `lifecycle.ts`.
- `src/modules/notes/domain/lifecycle.ts` — Pure, I/O-free rules for a note's life: statuses draft, published and archived, the events that move between them, what actions a caller may take, and two small facts (when to stamp `publishedAt`, body-length check). The transition graph is declared once here as a table and fed to the generic `defineLifecycle` primitive, which checks it at load.
- `src/modules/notes/events.ts` — Declares the domain event names that the notes module emits. Currently this is a single event, `note.published`. The event itself is defined in `./asyncapi.domain-events.yaml`, and this file gives it a typed constant for use in code. Per the file's doc comment, `note.published` also becomes a public webhook through `publicEvents` in `module.ts`.
- `src/modules/notes/factories.ts` — Test and seed fixture builder for the notes module. It produces a single draft note with every field defaulted, so callers only specify what matters to their case. It is reachable at `@modules/notes/factories` and deliberately kept out of the module barrel, because it writes rows directly and bypasses the rules a service enforces.
- `src/modules/notes/frontend-links.yaml` — A YAML file that declares named frontend routes for the notes module. It gives other code a single place to look up URL patterns by key instead of hardcoding paths.
- `src/modules/notes/index.ts` — Public barrel of the `notes` module. It is the only surface sibling modules may import from, and it re-exports the note service, its domain rules, and the publish event, plus the model's types.
- `src/modules/notes/metrics.ts` — Declares the Prometheus counters owned by the notes module and registers them on the shared metrics registry. Currently it holds a single counter that tracks how many notes have been created, which is used as a signal of whether the module is being used at all.
- `src/modules/notes/model.ts` — Defines the Mongoose schema, model and document types for a note (owner, status, optional cover images) and the wire-shape serialization transform shared by the repository and presenter. It is the notes module's single collection definition.
- `src/modules/notes/module.ts` — Declares the `notes` module's manifest, which is everything the module asks the application to do for it. Each optional capability is one manifest entry plus its own files, and each can be deleted on its own. The file's header calls `notes` the module to copy when starting a new domain, and the anchor of the core tests. A note has an owner and a draft, published, archived life.
- `src/modules/notes/module.yaml` — Declarative manifest for the `notes` module. It describes the module (summary, subdomain, tags, dependencies) and declares its rate limit. The module is meant to be copied as a template when starting a new domain, and it anchors the core tests with a simple note that moves through draft, published and archived states.
- `src/modules/notes/openapi.yaml` — OpenAPI 3.1 contract for the `notes` module. It declares the module's tag, error codes, account-export section and HTTP operations. Per its own description, Notes is the small, complete reference module to copy when starting a new one, and it anchors the core tests. It is standalone: it depends on no module, and no module depends on it.
- `src/modules/notes/presenter.ts` — Converts stored note data into the wire-shape `Note` declared by `openapi.yaml`, so every read and write returns the same thing. The only field a document cannot supply is `actions`. The caller's service decides it and passes it in; this file never computes it.
- `src/modules/notes/probes.ts` — Declares the notes module's probe collection: requests the OpenAPI contract cannot describe, which the generated API client collection runs as probes. The definition of a probe is owned by `scripts/contracts/client-collections-bundle.ts`. The file is marked for deletion once every refusal the module has is reachable from its contract. See `scripts/contracts/fragments.ts`.
- `src/modules/notes/rate-limits.ts` — Declares the notes module's rate-limit budgets as data and turns them into Express middleware. It currently defines a single budget: how many notes one caller may create per window. The file is marked as deletable if the module needs no budget (and its route mount).
- `src/modules/notes/repository.ts` — The single data-access point for the notes collection. It builds the standard CRUD and search repository from the shared factory, then adds the operations only notes need: scoped lookup, per-user erasure, conditional status moves, translatable-column and image writebacks, and sitemap queries. Per the module header, nothing outside the module imports it; the services are the door.
- `src/modules/notes/routes.ts` — The route table for the notes module. It builds an Express `Router` that maps note endpoints to controllers and attaches the middleware each one needs. A single `router.use(getAuth, isAuthOrCredential)` splits the file in two. Routes above it are public and routes below it require sign-in. Sign-in can be a session, an API key or a personal token. Which half a route belongs to depends only on where it is written.
- `src/modules/notes/rules.schema.ts` — Declares the schema of the notes module's `rules.yaml` and the spec for what `npm run regenerate` produces from it. `rules.yaml` holds the module's audit action names and analytics event names as data, which the PHP twin also copies. The "Here" part of the module doc says the file covers the note's two lists.
- `src/modules/notes/rules.yaml` — Declares the note module's audit action names and analytics event names, each with a description. It is a source list for code generation, not a runtime config. Per the header comment, `npm run regenerate` turns it into a generated TypeScript file (`rules.generated.ts`, named in the comment). The generated strings type the app-wide `AuditActionMap` / `AnalyticsEventMap` unions. Loading the list at runtime would widen those types to `string`.
- `src/modules/notes/services/actions.ts` — Computes, on the server, what a caller may do to each note row, so clients don't re-derive it. It asks the kernel which of the keys stated in `authorization.yaml` (`update`, `delete`, own rows or all) the caller holds per row, then lets the domain layer add the lifecycle's moves. The module doc notes it can be deleted if the module has nothing a client must grey out per row.
- `src/modules/notes/services/cover.ts` — Service for a note's cover image. It applies the output of the upload middleware to a note, hands a still-pending image to the digest pipeline, and deletes the cover it replaced. The header marks it as the module's upload capability, to be deleted along with the controller, route, contract path and manifest entry if the module has no upload.
- `src/modules/notes/services/crud.ts` — The notes service's create/read/search/update/delete door. It applies domain rules (body-length ceiling, initial status), talks to the notes repository, and announces outcomes via audit and a metric. Row visibility and editability come from the caller's keys, compiled into the query, so a row the caller may not touch is simply "not found". Status changes are not handled here (`./transition.ts` owns them).
- `src/modules/notes/services/index.ts` — The service-layer entry point for the notes module. It gathers the operations defined in the per-capability files (`crud.ts`, `cover.ts`, `transition.ts`) into one `noteService` object. Controllers call this object, and the module barrel publishes it. The individual functions aren't exported by name from here.
- `src/modules/notes/services/personal-data.ts` — Declares what the notes module holds about a person, for the account's two personal-data operations: export (collect) and erasure (erase). These are exposed on the module manifest as `personalData`, so `account` and `users` can call them without importing the notes module. Here the data is the notes an account owns and their cover images.
- `src/modules/notes/services/present.ts` — Turns a stored note document into the contract's `Note` wire shape. It offers two presentations: one for a signed-in caller, which includes what that caller may do to the note, and one for anyone (the public read), where no actions are allowed. It asks no other module anything.
- `src/modules/notes/services/transition.ts` — Implements the note lifecycle "doors": separate service functions that move a note between `draft`, `published` and `archived`. Each door checks the move against the domain, writes it with a conditional update so only one of two racing requests wins, and performs side effects (audit, outbox announcement, analytics) only for the winner.
- `src/modules/notes/sitemap.ts` — Defines the notes module's sitemap source: the list of public note pages that search engines may find. Only published notes are listed. Drafts and archived notes have no public page, so they are left out.
- `src/modules/notes/tests/contract/api.contract.test.ts` — HTTP-level contract tests for the `/notes` routes, judged against `openapi.yaml`. One read is made anonymously (a published note is public). Everything else is signed in with the admin key. Behavioural rules are covered by the integration suite. These tests check that each declared response is actually reachable. Cases needing a second account (another user's note returning 404, a read-only role) are left out because the "empty tier" has one sign-in and one identity.
- `src/modules/notes/tests/factories.ts` — Test helpers for the notes module that touch the test database. The pure builder (`makeNote`) lives in `src/modules/notes/factories.ts`, which the demo seed is built from. This file only persists what that builder returns and adds small read/write helpers for assertions.
- `src/modules/notes/tests/integration/capabilities.test.ts` — Integration tests for the notes module's optional capabilities, each proved on its own: the cover image (`setCover`), personal-data export and erasure, and the two writes the `locales` (translation) port makes on the notes collection. It runs against a real test database, with only the image store's `remove` and the audit port mocked.
- `src/modules/notes/tests/integration/rate-limit-429.test.ts` — Integration test showing that the note-creation rate limit (`createNoteLimiter`) refuses with a real HTTP 429 once a caller has used up its budget. It runs requests through the real `express-rate-limit` middleware. The unit test `src/modules/notes/tests/unit/routes.test.ts` mocks the limiter, so it can't show the refusal. The limiter is mounted on a trivial handler, not the real route. The real route's mount is covered by `routes.test.ts`.
- `src/modules/notes/tests/integration/service.test.ts` — Integration tests for `noteService` running against a real test database. They cover the behaviours named in the module doc: ownership enforced in the query (own, any, or nothing), the status lifecycle enforced on write, `publishedAt` stamped once, a publish announced exactly once, and the body-length ceiling read from the environment.
- `src/modules/notes/tests/integration/sitemap.test.ts` — Integration tests for the notes module's sitemap source (`notesSitemapSource`). They check that only published notes are listed, that each appears at its public page path, and that results can be paged. The sitemap's own files have separate tests, and this file covers only the notes source.
- `src/modules/notes/tests/spec-world.ts` — Declares what the `notes` module contributes to the shared "world" used by the test sweeps: a stored note that gets created for request paths that refer to one. The module's own header points to `docs/understand/modules-template.md`, which covers cleaning up by hand when a module is removed.
- `src/modules/notes/tests/unit/domain.test.ts` — Database-free unit tests for the note lifecycle rules in the notes domain layer: which events (`publish`, `archive`, `unarchive`) each `NoteStatus` allows, the resulting status, when `publishedAt` is stamped, the body-length ceiling, and the per-note action map shown to a caller.
- `src/modules/notes/tests/unit/lifecycle.property.test.ts` — Property-based tests (fast-check) for the note lifecycle in `src/modules/notes/domain/lifecycle.ts`. The event table is private, so the tests check only what callers see, `canApply` and `noteActionsFor`. They pin the invariants a client relies on: an open event is always legal, no open event leaves the note's status unchanged, and a caller who may not edit is offered no events. The runs use a fixed seed, so a counterexample can be copied into an ordinary `it()`.
- `src/modules/notes/tests/unit/manifest.test.ts` — Unit tests for the notes module manifest (the default export of `module.ts`). They check what the manifest hands to the application: its name and mount path, the public webhook projection, translatable fields, image targets, personal-data declarations, and rate limits. The module doc comment says these are also the pieces `account` and `users` call without importing this module.
- `src/modules/notes/tests/unit/routes.test.ts` — Unit tests that pin down the note route table in `src/modules/notes/routes.ts`. Everything below `router.use(getAuth, isAuthOrCredential)` is protected purely by its position in the file. A route typed into the wrong half would look fine either way, so the assertions check position and guard order directly.
- `src/modules/notes/tests/unit/schema-contract.test.ts` — Unit test suite that pins down the contract of `noteSchema`: which fields are required, what values `status` may take and its starting value, that `publishedAt` has no default, which compound index exists for an owner's note list, and that timestamps are enabled. It inspects the schema definition directly rather than exercising stored documents.
- `src/modules/notes/title-rule.ts` — Defines the single validation/normalization rule for a note's title, so every entry point that accepts a title applies the same logic. The title is bounded as the API contract bounds it and trimmed first, so a whitespace-only title like `"   "` is rejected as a field-level 422 instead of being stored as a blank value.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
