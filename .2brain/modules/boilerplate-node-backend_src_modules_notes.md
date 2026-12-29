---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/notes/
files: 42
updated: 2026-12-29T06:51:35.841936+00:00
---

# src/modules/notes/

## Purpose

The `notes` module is a small, complete domain: notes with an owner and a draft → published → archived lifecycle. It is the reference module to copy when starting a new domain, and the core tests are anchored on it. The header comments say it should stay standalone: it depends on no module, and no module depends on it. Nothing enforces that. Everything the module asks of the app is declared in `module.ts`. This includes HTTP routes, contracts, authorization, audit and analytics names, metrics, rate limits, webhooks, sitemap and personal-data hooks.

## Key parts

- **Manifest and entry points**
  - `module.ts` is the manifest.
  - `index.ts` is the public barrel, and the only surface sibling modules may import. It exposes the service, domain rules, the publish event and the model types.
- **HTTP layer**
  - `routes.ts` is the route table. It states each route's permission and middleware. Public routes come first, then a single `router.use(getAuth, isAuthOrCredential)` gates everything after it.
  - `controllers/` holds thin controllers. Most are built on shared factories (get, search, update, create). Delete and the cover upload are hand-written.
  - `post-note-event.ts` builds the publish, archive and unarchive "action doors" with one factory.
  - Search is exposed as both `GET /notes` and `POST /notes/search`.
- **Services**
  - `services/index.ts` gathers `crud`, `cover` and `transition` into a single `noteService` object.
  - `crud.ts` compiles each caller's permission keys into the query filter, so rows the caller can't touch read as "not found".
  - `transition.ts` owns status changes. It writes conditionally, so of two racing requests one wins and the other gets a 409. Only the winner runs side effects. Publishing stamps `publishedAt`, announces `note.published` through the outbox and emits an analytics event.
  - `cover.ts` handles the cover image upload, and `personal-data.ts` handles account export and erasure.
  - `actions.ts` and `present.ts` compute the per-caller `actions` and produce the wire shape.
- **Domain**
  - `domain/lifecycle.ts` is a pure transition table built with the shared `defineLifecycle` primitive.
  - `domain/index.ts` is its barrel. Lint is said to keep this layer free of Express, Mongoose and tier dependencies.
- **Persistence**
  - `model.ts` holds the Mongoose schema and serialization.
  - `repository.ts` is built on the shared `createRepository`. It adds scoped lookup, per-user erasure, conditional status moves and sitemap queries. Nothing outside the module imports it.
  - `presenter.ts` shapes stored data into the contract's `Note`.
- **Contracts and declarative rules**
  - `openapi.yaml` is the HTTP contract. It also covers the module's section of the account export.
  - `asyncapi.domain-events.yaml` and `asyncapi.webhooks.yaml` are fragments merged into the shared contracts.
  - `authorization.yaml` and `authorization-roles.yaml` define the rules and the role grants. The roles file is merged by `npm run regenerate`.
  - `rules.yaml` and `rules.schema.ts` list the audit actions and analytics events. `npm run regenerate` turns them into `rules.generated.ts`.
  - `frontend-links.yaml` maps symbolic link names to page paths.
- **Cross-cutting declarations**
  - `audit.ts` and `analytics.ts` augment the app-wide `AuditActionMap` and analytics event-name unions.
  - `events.ts` holds the `note.published` constant.
  - `config.ts` declares the env vars, currently only the maximum note body length.
  - `metrics.ts` has the notes-created counter.
  - `rate-limits.ts` has the create budget.
  - `sitemap.ts` lists published notes only.
  - `probes.ts` holds API probes for refusal cases the contract can't describe.
- **Test support**
  - `factories.ts` has the `makeNote` builder. It is not exported from the barrel.
  - `tests/factories.ts` adds the database-persisting helpers.

## How it connects

- **`src/kernel/`**: The authorization keys, the domain lifecycle primitive and the shared factories come from shared code. `actions.ts` asks the kernel which `update` and `delete` keys the caller holds.
- **`src/infrastructure/` (http, persistence, config, observability, adapters)**: These supply the Express and rate-limit plumbing, the Mongo repository and model support, the env config, the Prometheus registry and the audit and analytics ports. The module augments the audit and analytics ports' name maps.
- **`src/modules/webhooks/`**: `note.published` is exposed as a public webhook through `publicEvents` in `module.ts`. The delivery side is described in `asyncapi.webhooks.yaml`, which uses the Standard Webhooks envelope.
- **`src/modules/api-keys/` and `src/modules/personal-tokens/`**: Routes behind the auth gate accept a session, an API key or a personal token. Those credential types come from these modules.
- **`account` and `users`**: They call `collectPersonalData` and `eraseForUser` through the manifest's `personalData` declaration, so they never import `notes`.
- **Repository root**: Merged contracts live under `shared/` (`shared/contracts/...`, `shared/rules/...`).

## Where to start

- `module.ts`: it shows everything the module registers in one place, and it is the template to copy.
- `routes.ts`: it shows each endpoint, its permission and its middleware order. Follow a route into `services/crud.ts` or `services/transition.ts` for the behavior.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_notes["src/modules/notes/"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_api_keys["src/modules/api-keys/<br/>24 files"]
    m_src_modules_personal_tokens["src/modules/personal-tokens/<br/>24 files"]
    m_src_modules_webhooks["src/modules/webhooks/<br/>40 files"]
    m_src_modules_notes --- m_src_infrastructure
    m_src_modules_notes --- m_src_infrastructure_adapters
    m_src_modules_notes --- m_src_infrastructure_config
    m_src_modules_notes --- m_src_infrastructure_http
    m_src_modules_notes --- m_src_infrastructure_observability
    m_src_modules_notes --- m_src_infrastructure_persistence
    m_src_modules_notes --- m_src_kernel
    m_src_modules_notes --- m_src_modules_api_keys
    m_src_modules_notes --- m_src_modules_personal_tokens
    m_src_modules_notes --- m_src_modules_webhooks
    style m_src_modules_notes stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_api-keys|src/modules/api-keys/]] · [[boilerplate-node-backend_src_modules_personal-tokens|src/modules/personal-tokens/]] · [[boilerplate-node-backend_src_modules_webhooks|src/modules/webhooks/]]

## Files
- `src/modules/notes/analytics.ts` — Declares the analytics event names the `notes` module fires. It augments the analytics port's name map, so the app-wide event-name union grows when the module is enabled. The module doc says the one event here is `note_published`, fired when a publish lands. The file can be deleted if the module reports nothing to analytics. In that case the `emitAnalyticsEvent` call must be dropped too.
- `src/modules/notes/asyncapi.domain-events.yaml` — AsyncAPI fragment declaring the domain events the note module emits. It is not a standalone document: per its header comment, it is merged into the `domain-events` section of `shared/contracts/asyncapi.domain-events.yaml` and is backend-only. Currently it defines a single event, fired when a note becomes `published`.
- `src/modules/notes/asyncapi.webhooks.yaml` — AsyncAPI fragment declaring the `notes` module's single outbound webhook, `note.published`. It isn't a standalone document. It is merged into the `webhooks` section of the bundled contract only while the notes module exists, so deleting the module removes its events from the contract. Each event uses the Standard Webhooks envelope `{ type, timestamp, data }`.
- `src/modules/notes/audit.ts` — Declares the audit actions the `notes` module emits. It re-exports the generated action vocabulary and uses TypeScript module augmentation to add the module's action type to the app-wide `AuditActionMap`. The union of audit actions therefore grows only with the modules that are enabled. The covered events are create, update, status change, delete and cover change of a note, and they are listed in `rules.yaml`.
- `src/modules/notes/authorization-roles.yaml` — Declares which permissions each role or audience holds from the notes module. Its entries are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The authorization model is described in `docs/understand/authorization-model.md`.
- `src/modules/notes/authorization.yaml` — Declares the authorization rules and rule sets for the `notes` module's `Note` subject. It separates "own notes" actions from "staff" actions that cover every note. The header comment says the rules and sets leave with the module if this file is deleted.
- `src/modules/notes/config.ts` — Declares the environment variables the notes module reads, once, with types and validation checked at boot. By the project convention stated in the file, no other file reads `process.env`. The only setting here is the maximum length of a note body.
- `src/modules/notes/controllers/delete-note.ts` — Express controller for `DELETE /notes/:id`. It permanently removes a note. It is hand-written because the shared delete factory serves the soft/hard delete triplet, and the notes module has no soft-delete tier.
- `src/modules/notes/controllers/get-note.ts` — Defines the read-one controller for `GET /notes/:id`. It is a single call to the shared item-controller factory, which owns the 404 behavior: an unknown id and a malformed id get the same answer. The route sits above the auth gate because a published note is open to anyone.
- `src/modules/notes/controllers/get-notes.ts` — Controller for searching notes. A single search is exposed in two forms, `GET /notes` (query string) and `POST /notes/search` (DTO body). The file only wires things together. It builds a query schema, then hands decoding, the service call and response shaping to the shared search-controller factory.
- `src/modules/notes/controllers/post-note-event.ts` — Defines the three lifecycle "action door" controllers for notes: `POST /notes/:id/publish`, `/archive` and `/unarchive`. The controllers are deliberately thin. They validate the id, call the matching service function and send the response. The business rules live in the note service. The three differ only in which service function they call, so one factory builds all of them.
- `src/modules/notes/controllers/post-note.ts` — Controller for `POST /notes`. It validates the request body, calls the note service to create a draft owned by the caller, and replies `201 Created` with a `Location` header. It follows the standard create-controller pattern used across modules.
- `src/modules/notes/controllers/put-note-cover.ts` — Express controller for `PUT /notes/:id/cover`. It reads the image that the upload middleware left on the request and passes it to the note service to replace the note's cover. The file also serves as a template: in any module with an upload, an upload controller does this same job. The header says to delete it if the module has no upload, along with `src/modules/notes/services/cover.ts`, the route and the contract path.
- `src/modules/notes/controllers/update-note.ts` — Defines the HTTP controllers for `PUT /notes/:id` (replace) and `PATCH /notes/:id` (merge). Both share one pipeline built by the shared update factory. The factory also handles the id check, `If-Match` and the `ETag`. This file supplies only the note-specific parts: the two body schemas and the service call.
- `src/modules/notes/domain/index.ts` — Barrel file for the notes module's domain layer. The layer holds pure rules with no Express, Mongoose or tier dependencies, and the module comment says lint enforces this. The file re-exports the status lifecycle and the two small facts attached to it from `./lifecycle`. Other code imports from here instead of reaching into `lifecycle.ts`.
- `src/modules/notes/domain/lifecycle.ts` — Defines the note lifecycle (draft, published, archived) as pure domain rules with no I/O. It declares the allowed events and their status transitions in one `as const` table. It builds the lifecycle through the shared `defineLifecycle` primitive and exposes small predicates and helpers derived from it.
- `src/modules/notes/events.ts` — Declares the domain event names that the notes module emits, as typed constants. Currently it holds only `note.published`, which is defined in `./asyncapi.domain-events.yaml` and is also exposed as a public webhook through `publicEvents` in `module.ts`. The file header says to delete it if a module announces nothing to the rest of the app.
- `src/modules/notes/factories.ts` — Test and seed fixture builder for the notes module. It builds a single draft note with every field defaulted, so callers only specify what matters to their case. It is reachable at `@modules/notes/factories` and is deliberately not exported from the module barrel, because it writes rows without going through the rules a service enforces.
- `src/modules/notes/frontend-links.yaml` — Declares the frontend route links for the notes module. It maps a symbolic link name to a URL path template, so other code can refer to a page by name instead of hard-coding the path.
- `src/modules/notes/index.ts` — Public barrel for the `notes` module. It is the only surface sibling modules may import from. It re-exports the note service, its domain rules, the publish event, and the model's types.
- `src/modules/notes/metrics.ts` — Declares the Prometheus counters owned by the notes module and registers them on the shared metrics registry. At the moment it holds one counter, which tracks how many notes have been created. The file header describes this as the number that shows whether anyone is using the module.
- `src/modules/notes/model.ts` — Defines the Mongoose schema, model and wire-shape serialization for a note (owner, status, optional cover image). It is the single collection definition shared by the repository and presenter.
- `src/modules/notes/module.ts` — Declares the `notes` module's manifest, which is everything the module asks the application to do for it. Notes are small items with an owner and a draft, published, archived lifecycle. The file doubles as the template to copy when starting a new domain, and the core tests are anchored on it. The header comment says the module should stay standalone: it depends on no module, and no module depends on it. It also says the module's shape should not change lightly. Nothing enforces either rule.
- `src/modules/notes/openapi.yaml` — This is the OpenAPI 3.1.0 contract for the `notes` module. It describes the module's HTTP operations, its error codes, and its section of the account data export. The `Notes` tag describes the module as the small, complete domain to copy when starting a new one. It is also the anchor of the core tests. It is standalone: it depends on no module, and no module depends on it.
- `src/modules/notes/presenter.ts` — Turns stored note data into the wire shape that `openapi.yaml` declares, so every read and write answers with the same `Note`. The one field a stored document can't supply is `actions`. The caller's service decides it and passes it in, and this file never computes it.
- `src/modules/notes/probes.ts` — Defines the notes module's "probe" collection: API requests the OpenAPI contract cannot describe, which the generated API client collection runs as probes. The file covers three refusal cases: an unreachable id read anonymously, a malformed id on a write, and a move of an absent note. Its header says to delete it if every refusal the module has becomes reachable from its contract.
- `src/modules/notes/rate-limits.ts` — Declares the notes module's rate-limit budgets as data and turns them into Express middleware. It exists so the module's limits are listed on `module.ts` (as `rateLimits`) and enforced through the shared `buildRateLimiter` that every module uses. Currently it defines one budget: how many notes a caller may create per window.
- `src/modules/notes/repository.ts` — The notes module's single access point to its Mongo collection. It builds on the shared `createRepository` factory, which supplies CRUD and search, and adds the operations only notes need: scoped lookup, per-user erasure, conditional status moves, translatable-column and image-writeback hooks, and sitemap queries. Per its header, nothing outside the module imports it. The services are the way in.
- `src/modules/notes/routes.ts` — The route table for the notes module. It builds an Express `Router` that maps note endpoints to their controllers and states, on each route, the permission it needs and the middleware that runs before the controller. Placement matters: public routes come before a single `router.use(getAuth, isAuthOrCredential)`, and every route after it requires a signed-in caller (a session, an API key or a personal token).
- `src/modules/notes/rules.schema.ts` — Defines the schema of the notes module's `rules.yaml` and the spec for what `npm run regenerate` writes from it. `rules.yaml` holds the module's audit action names and analytics event names as data, which the PHP twin copies. The file declares the notes module's two lists.
- `src/modules/notes/rules.yaml` — Declares the note module's audit action names and analytics event names, each with a description. It isn't read at runtime. `npm run regenerate` turns it into `rules.generated.ts`. The strings type the app-wide `AuditActionMap` and `AnalyticsEventMap` unions, and a list loaded at runtime would widen them to `string`.
- `src/modules/notes/services/actions.ts` — Computes, per note row, what the calling user may do (`NoteActions`), so clients don't re-derive permissions themselves. It asks the kernel which of the `update` and `delete` keys from `authorization.yaml` the caller holds on each row (own rows or all), then lets the domain lifecycle add its own allowed moves based on the note's status.
- `src/modules/notes/services/cover.ts` — Implements the "note cover image" upload capability for the notes module. It takes the image fields the upload middleware produced, writes them onto a note, hands a still-pending image to the digest pipeline, deletes the cover it replaced, and records an audit entry. It is the template for any module with an upload, and can be deleted if the module has none.
- `src/modules/notes/services/crud.ts` — The notes service's create, read, search, update and delete operations. It applies domain rules, talks to the notes repository, and records audit entries and metrics. Row-level access is not hand-coded: each caller's keys are compiled into the query filter, so a row the caller may not touch is simply "not found". Status changes are not handled here; `./transition.ts` owns them.
- `src/modules/notes/services/index.ts` — The notes module's service layer entry point. It gathers the operations from the per-capability files (`crud`, `cover`, `transition`) into a single `noteService` object. Controllers call this object, and the module barrel publishes it. Individual functions are not exported by name.
- `src/modules/notes/services/personal-data.ts` — Implements the notes module's personal-data hooks: exporting everything an account owns (`collectPersonalData`) and erasing it (`eraseForUser`). The module manifest declares these as `personalData`, so `account` and `users` can call them without importing the notes module.
- `src/modules/notes/services/present.ts` — Turns a stored note document into the contract's `Note` wire shape in two variants: one for a signed-in caller, with the actions that caller may take, and one for the public read, where no actions are allowed. It asks no other module anything.
- `src/modules/notes/services/transition.ts` — Implements the note lifecycle "action doors": separate service functions for moving a note between `draft`, `published` and `archived`. Each door checks legality with the domain, writes conditionally on the status that was read (so of two racing requests one wins and the other gets a 409), and runs side effects only for the winner. Moving into `published` stamps `publishedAt` the first time, announces `note.published` through the outbox, and emits an analytics event.
- `src/modules/notes/sitemap.ts` — Defines the sitemap source for the notes module. It lists every published note at its public page so search engines can find it. Drafts and archived notes have no public page, so they are left out.
- `src/modules/notes/tests/factories.ts` — Test helpers that persist notes to the test database and read them back. The pure builder (`makeNote`) lives one level up in the notes module's `factories.ts`, which the demo seed is also built from. This file only adds the database-touching layer on top of it.
- `src/modules/notes/tests/spec-world.ts` — Declares what the `notes` module contributes to the shared "spec world" used by the sweeps (cross-cutting test runs). It seeds a stored note and tells the sweeps which paths and literal values refer to it. `note` is the translatable entity kind that every checkout keeps, so translation paths resolve to a real row whichever shop modules are deployed.
- `src/modules/notes/title-rule.ts` — Defines the note title validation rule in one place. The rule is shared by the two code paths that accept a title: the owner's own endpoint and the generic translator's path. Both apply the same trimming and bounds.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
