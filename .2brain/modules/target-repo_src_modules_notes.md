---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/modules/notes/
files: 53
updated: 2026-12-14T14:25:11.812450+00:00
---

# src/modules/notes/

## Purpose

The `notes` module is a small, complete domain: notes with an owner and a draft → published → archived lifecycle. It owns the HTTP API, persistence, authorization rules, audit and analytics declarations, and contract fragments for notes. It is also the template to copy when starting a new domain, and the core tests are anchored on it. Its headers say it should stay standalone, depending on no module and with no module depending on it, but nothing enforces that.

## Key parts

- **Manifest and wiring**: `module.ts` declares everything the module asks the app to do. `routes.ts` is the Express route table. Public routes sit above a single `getAuth, isAuth` gate and signed-in routes sit below it. `index.ts` is the only surface siblings may import.
- **Controllers** (`controllers/`): thin HTTP handlers for create, read-one, search (`GET /notes` and `POST /notes/search`), update (PUT/PATCH), delete, the publish/archive/unarchive "action doors", and cover upload. Most delegate to shared controller factories.
- **Services** (`services/`): `noteService` (assembled in `services/index.ts`) is what controllers call.
  - `crud.ts` handles create, read, search, update and delete, with audit and metrics. It compiles the caller's access keys into query filters, so a row the caller may not touch is simply "not found".
  - `transition.ts` handles status moves. Writes are conditional on the status that was read, so of two racing requests the loser gets a 409. Moving into `published` stamps `publishedAt`, announces `note.published` via the outbox, and emits an analytics event.
  - `cover.ts` handles cover images.
  - `actions.ts` computes what the caller may do per note.
  - `present.ts` builds the wire shape.
  - `personal-data.ts` implements export and erasure.
- **Domain** (`domain/`): pure lifecycle rules built on the shared `defineLifecycle` primitive. They have no I/O, and lint enforces that.
- **Persistence**: `model.ts` holds the Mongoose schema and serialization. `repository.ts` is the only door to the collection and is not imported outside the module. `presenter.ts` shapes stored data into the contract's `Note`.
- **Contracts and declarative config**:
  - `openapi.yaml` is the HTTP contract.
  - `asyncapi.domain-events.yaml` and `asyncapi.webhooks.yaml` are fragments merged into shared contracts. `webhooks` carries `note.published`.
  - `authorization.yaml` and `authorization-roles.yaml` hold the authorization rules and role grants.
  - `rules.yaml` and `rules.schema.ts` feed code generation for audit actions and analytics events.
  - `frontend-links.yaml` names frontend routes.
- **Cross-cutting declarations**: `audit.ts` and `analytics.ts` use TypeScript module augmentation to grow app-wide unions. `events.ts`, `metrics.ts` (a created-notes counter), `rate-limits.ts` (per-account create budget), `config.ts` (the env var for max body length) and `sitemap.ts` (published notes only).
- **Testing support**: `factories.ts` builds fixtures and is deliberately kept out of the barrel. `probes.ts` covers refusal cases the contract can't describe. `tests/` holds contract tests, among others.

## How it connects

- **`shared/`**: the contract fragments (`asyncapi.*.yaml`) and the role and rule YAMLs are merged into `shared/contracts/` and `shared/rules/` when `npm run regenerate` runs. Lifecycle and CRUD/search machinery come from shared primitives and factories.
- **`src/infrastructure/` (`http`, `adapters`)**: controllers, routes, rate limiting and upload middleware sit on the HTTP layer. The analytics port is augmented in `analytics.ts`, and `repository.ts` builds on the shared `createRepository`.
- **`src/modules/webhooks/`**: `module.ts`'s `publicEvents` exposes `note.published` as a public webhook, and the event is declared in `asyncapi.webhooks.yaml`.
- **`src/modules/locales/`**: the repository includes translation writes. The evidence here doesn't show the details of the link.
- **`account` / `users`**: these call the module's `personalData` hooks through the manifest, without importing it.
- **`scripts/contracts/`** and **`scenarios/`**: tooling and scenario runs that consume the contract and probe definitions.

## Where to start

- `module.ts`: the manifest shows everything the module registers, and it is the file to copy for a new domain.
- `services/transition.ts` (with `domain/lifecycle.ts`): this is where the module's real business rules live, and it shows the service → repository → outbox pattern.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_notes["src/modules/notes/"]
    m_scenarios["scenarios/<br/>36 files"]
    m_scripts_contracts["scripts/contracts/<br/>47 files"]
    m_shared["shared/<br/>26 files"]
    m_src["src/<br/>64 files"]
    m_src_infrastructure["src/infrastructure/<br/>94 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_modules_locales["src/modules/locales/<br/>55 files"]
    m_src_modules_webhooks["src/modules/webhooks/<br/>72 files"]
    m_src_modules_notes --- m_scenarios
    m_src_modules_notes --- m_scripts_contracts
    m_src_modules_notes --- m_shared
    m_src_modules_notes --- m_src
    m_src_modules_notes --- m_src_infrastructure
    m_src_modules_notes --- m_src_infrastructure_adapters
    m_src_modules_notes --- m_src_infrastructure_http
    m_src_modules_notes --- m_src_modules_locales
    m_src_modules_notes --- m_src_modules_webhooks
    style m_src_modules_notes stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts_contracts|scripts/contracts/]] · [[target-repo_shared|shared/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_modules_locales|src/modules/locales/]] · [[target-repo_src_modules_webhooks|src/modules/webhooks/]]

## Files
- `src/modules/notes/analytics.ts` — Declares the analytics event names the `notes` module fires and registers them into the app-wide analytics event-name union. It does this through TypeScript module augmentation of the analytics port, so the union grows with whichever modules are enabled. The module's one event is `note_published`, fired when a publish lands.
- `src/modules/notes/asyncapi.domain-events.yaml` — AsyncAPI fragment describing the domain events the note module emits. It is merged into the `domain-events` section of `shared/contracts/asyncapi.domain-events.yaml`, is backend-only, and is a fragment rather than a standalone document.
- `src/modules/notes/asyncapi.webhooks.yaml` — An AsyncAPI **fragment** (not a standalone document) that declares the notes module's webhook events. Its only event is `note.published`. The fragment is merged into the `webhooks` section of the contract only while the notes module exists, so deleting the module removes its events from the contract.
- `src/modules/notes/audit.ts` — Declares the audit actions the `notes` module emits. It re-exports the generated action vocabulary and uses TypeScript module augmentation to add the module's action type to the app-wide `AuditActionMap`. The union of audit actions therefore grows only with the modules that are enabled. The covered events are create, update, status change, delete and cover change of a note, and they are listed in `rules.yaml`.
- `src/modules/notes/authorization-roles.yaml` — Declares which permissions each role or audience holds from the notes module. Its entries are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The authorization model is described in `docs/understand/authorization-model.md`.
- `src/modules/notes/authorization.yaml` — Declares the authorization rules and rule sets for the `notes` module. It defines what actions can be performed on the `Note` subject and bundles those actions into named sets. Per the file's own comment, the rules and sets are removed together with the module when the file is deleted.
- `src/modules/notes/config.ts` — Declares the environment variables the notes module reads, once, with types and validation checked at boot. By the project convention stated in the file, no other file reads `process.env`. The only setting here is the maximum length of a note body.
- `src/modules/notes/controllers/delete-note.ts` — Express controller for `DELETE /notes/:id`. It permanently removes a note. It is hand-written because the shared delete factory serves the soft/hard delete triplet, and the notes module has no soft-delete tier.
- `src/modules/notes/controllers/get-note.ts` — Defines the read-one controller for `GET /notes/:id`. It is a single call to the shared item-controller factory, which owns the 404 behavior. An unknown id and a malformed one get the same response. The route sits above the auth gate because a published note is open to anyone.
- `src/modules/notes/controllers/get-notes.ts` — Controller for the notes search endpoints. A single handler serves both `GET /notes` (query-string form) and `POST /notes/search` (JSON body form). It is a thin wrapper that delegates to the shared search-controller factory and the notes service.
- `src/modules/notes/controllers/post-note-event.ts` — Defines the three lifecycle "action door" controllers for notes: `POST /notes/:id/publish`, `/archive` and `/unarchive`. The controllers are deliberately thin. They validate the id, call the matching service function and send the response. The business rules live in the note service. The three differ only in which service function they call, so one factory builds all of them.
- `src/modules/notes/controllers/post-note.ts` — Controller for `POST /notes`. It validates the request body, calls the note service to create a draft owned by the caller, and replies `201 Created` with a `Location` header. It follows the standard create-controller pattern used across modules.
- `src/modules/notes/controllers/put-note-cover.ts` — Express controller for `PUT /notes/:id/cover`. It reads the image that the upload middleware left on the request and passes it to the note service to replace the note's cover. It serves as the module's example of an upload controller. The file's header says to delete it, along with `src/modules/notes/services/cover.ts`, the route and the contract path, if a module has no upload.
- `src/modules/notes/controllers/update-note.ts` — Defines the HTTP controllers for `PUT /notes/:id` (replace) and `PATCH /notes/:id` (merge). Both share one pipeline built by the shared update factory. The factory also handles the id check, `If-Match` and the `ETag`. This file supplies only the note-specific parts: the two body schemas and the service call.
- `src/modules/notes/domain/index.ts` — Barrel file for the notes module's domain layer. The layer holds pure rules with no Express, Mongoose or tier dependencies, and the module comment says lint enforces this. The file re-exports the status lifecycle and the two small facts attached to it from `./lifecycle`. Other code imports from here instead of reaching into `lifecycle.ts`.
- `src/modules/notes/domain/lifecycle.ts` — Defines the note lifecycle (draft, published, archived) as pure domain rules with no I/O. It declares the allowed events and their status transitions in one `as const` table. It builds the lifecycle through the shared `defineLifecycle` primitive and exposes small predicates and helpers derived from it.
- `src/modules/notes/events.ts` — Declares the domain event names the notes module emits, as typed constants. Currently it holds only `note.published`. The event itself is defined in `./asyncapi.domain-events.yaml`, and this file is the code-side handle for it. Per the file's doc comment, `module.ts`'s `publicEvents` also exposes the event as a public webhook.
- `src/modules/notes/factories.ts` — Test and seed fixture builder for the notes module. It builds one draft note with every field defaulted, so callers only specify what they care about. It is reachable at `@modules/notes/factories` and deliberately kept out of the module barrel, because it writes rows without going through the rules a service enforces.
- `src/modules/notes/frontend-links.yaml` — Declares named frontend route links for the notes module. It maps a symbolic link name to a URL path template, so other code can refer to a page by name instead of hard-coding the path.
- `src/modules/notes/index.ts` — Public barrel for the `notes` module. It is the only surface sibling modules may import from. It re-exports the note service, its domain rules, the publish event, and the model's types.
- `src/modules/notes/metrics.ts` — Declares the Prometheus counters owned by the notes module and registers them on the shared metrics registry. At the moment it holds one counter, which tracks how many notes have been created. The file header describes this as the number that shows whether anyone is using the module.
- `src/modules/notes/model.ts` — Defines the Mongoose schema, model and wire-shape serialization for a note (owner, status, optional cover image). It is the single collection definition shared by the repository and presenter.
- `src/modules/notes/module.ts` — Declares the `notes` module's manifest, which is everything the module asks the application to do for it. Notes are small items with an owner and a draft, published, archived lifecycle. The file doubles as the template to copy when starting a new domain, and the core tests are anchored on it. The header comment says the module should stay standalone: it depends on no module, and no module depends on it. It also says the module's shape should not change lightly. Nothing enforces either rule.
- `src/modules/notes/openapi.yaml` — OpenAPI 3.1 contract for the `notes` module (version `0.1.0`). It declares the module's HTTP operations, request and response schemas, error codes and personal-data export section. The `Notes` tag description calls the module the small, complete domain to copy when starting a new one, and the anchor of the core tests. It is standalone: it depends on no module and no module depends on it.
- `src/modules/notes/presenter.ts` — Turns stored note data into the wire shape that `openapi.yaml` declares, so every read and write answers with the same `Note`. The one field a stored document can't supply is `actions`. The caller's service decides it and passes it in, and this file never computes it.
- `src/modules/notes/probes.ts` — Defines the notes module's "probe" collection: API requests the OpenAPI contract cannot describe, which the generated API client collection runs as probes. The file covers three refusal cases: an unreachable id read anonymously, a malformed id on a write, and a move of an absent note. Its header says to delete it if every refusal the module has becomes reachable from its contract.
- `src/modules/notes/rate-limits.ts` — Declares the notes module's rate-limit budgets as data and turns them into Express middleware. The module has one budget: a per-account limit on creating notes. The file is a template-style module file. Its header says to delete it if the module needs no budget and no route mount.
- `src/modules/notes/repository.ts` — The notes module's data-access layer, and the only door to the notes collection. It takes the shared CRUD and search repository from `createRepository` and adds the operations that only notes need: scoped reads, user erasure, conditional status moves, image and translation writes, and sitemap queries. Per its header, nothing outside the module imports it. The service layer is the entry point.
- `src/modules/notes/routes.ts` — Defines the Express route table for the notes module. Public routes sit above a single `router.use(getAuth, isAuth)`, and everything below that line requires a signed-in user. Whether a route is public or signed-in depends only on where it is declared. Each route names the one permission its action needs.
- `src/modules/notes/rules.schema.ts` — Defines the schema of the notes module's `rules.yaml` and the spec for what `npm run regenerate` writes from it. `rules.yaml` holds the module's audit action names and analytics event names as data, which the PHP twin also copies. For the notes module, this file declares the two lists.
- `src/modules/notes/rules.yaml` — Declares the notes module's audit action names and analytics event names, each with a description. The file is a source of truth for code generation and is not read at runtime. `npm run regenerate` generates a TypeScript file from it. The strings type the app-wide `AuditActionMap` and `AnalyticsEventMap` unions, and a list loaded at runtime would widen them to `string`.
- `src/modules/notes/services/actions.ts` — Computes, per note row, what the calling user may do (`NoteActions`), so clients don't re-derive permissions themselves. It asks the kernel which of the `update` and `delete` keys from `authorization.yaml` the caller holds on each row (own rows or all), then lets the domain lifecycle add its own allowed moves based on the note's status.
- `src/modules/notes/services/cover.ts` — Implements the note cover-image upload capability. It applies the image fields produced by the upload middleware to a note, hands a still-pending image to the digest pipeline, and removes the cover it replaced. The header marks it as deletable if the module has no upload (along with the controller, route, contract path and manifest entry).
- `src/modules/notes/services/crud.ts` — The notes module's service layer for create, read, search, update and delete. It applies domain rules, talks to the repository, and records audit entries and metrics. It also compiles the caller's access keys into query filters, so a row the caller may not touch is simply "not found". Status changes are not handled here; they go through `./transition.ts`.
- `src/modules/notes/services/index.ts` — The notes module's service layer entry point. It gathers the operations that live in separate files (CRUD, cover, status transitions) into one `noteService` object. Controllers call that object, and the module barrel publishes it.
- `src/modules/notes/services/personal-data.ts` — Implements the notes module's personal-data hooks: exporting everything an account owns (`collectPersonalData`) and erasing it (`eraseForUser`). The module manifest declares these as `personalData`, so `account` and `users` can call them without importing the notes module.
- `src/modules/notes/services/present.ts` — Turns a stored note document into the contract's `Note` wire shape in two variants: one for a signed-in caller, with the actions that caller may take, and one for the public read, where no actions are allowed. It asks no other module anything.
- `src/modules/notes/services/transition.ts` — Implements the note lifecycle "action doors": separate service functions for moving a note between `draft`, `published` and `archived`. Each door checks legality with the domain, writes conditionally on the status that was read (so of two racing requests one wins and the other gets a 409), and runs side effects only for the winner. Moving into `published` stamps `publishedAt` the first time, announces `note.published` through the outbox, and emits an analytics event.
- `src/modules/notes/sitemap.ts` — Defines the sitemap source for the notes module. It lists every published note at its public page so search engines can find it. Drafts and archived notes have no public page, so they are left out.
- `src/modules/notes/tests/contract/api.contract.test.ts` — Contract tests for every `/notes` route over HTTP, judged against the OpenAPI spec. Each declared response should be reached at least once. Behavioural rules belong to the integration suite. One read is open to anonymous callers (a published note). The other routes need sign-in, and results are narrowed by who is asking. Someone else's note is a 404, never a 403, so an id reveals nothing about ownership.
- `src/modules/notes/tests/factories.ts` — Test helpers that persist notes to the test database and read them back. The pure builder (`makeNote`) lives one level up in the notes module's `factories.ts`, which the demo seed is also built from. This file only adds the database-touching layer on top of it.
- `src/modules/notes/tests/integration/capabilities.test.ts` — Integration tests that prove the notes module's optional capabilities one at a time: the cover image (`setCover`), personal-data export and erasure, and the writes the `locales` (translation) port makes on the notes collection. It runs against a real test database (`setupTestDb`). The image store and the audit port are mocked.
- `src/modules/notes/tests/integration/service.test.ts` — Integration tests for `noteService` running against a real test database. They cover ownership-scoped queries (own, any, or nothing), the status lifecycle enforced on write, one-time stamping of `publishedAt`, exactly-once announcement of a publish, and a body-length ceiling read from the environment.
- `src/modules/notes/tests/integration/sitemap.test.ts` — Integration tests for `notesSitemapSource`, the notes module's contribution to the sitemap. They check that only published notes are listed, each at its public page path, and that paging is sliced and ordered consistently. The sitemap's own behaviour is tested elsewhere; this file covers only the notes source.
- `src/modules/notes/tests/integration/translations.test.ts` — Integration tests for translating a note's `title` through the `/locales` API. The tests check the full flow. The `notes` module registers itself as a translatable entity type. The default language is the row's own title, and the translations endpoint refuses it. Other languages are stored as separate translation rows that leave the note's title untouched. The file also covers reading and searching notes in the request's language.
- `src/modules/notes/tests/spec-world.ts` — Declares what the `notes` module adds to the shared "spec world" used by the sweeps. It seeds a stored note, so translation paths that name an entity of kind `note` resolve to a real row. `note` is the translatable entity every checkout keeps, so this works whichever shop modules are deployed.
- `src/modules/notes/tests/unit/analytics.test.ts` — Unit test that pins the notes module's analytics event vocabulary string by string. The constant's name can be refactored freely, but the emitted string is what Umami keys its series on, so changes to it must be deliberate.
- `src/modules/notes/tests/unit/domain.test.ts` — Database-free unit tests for the notes module's lifecycle rules. They cover which events each note status allows, the status each event produces, when `publishedAt` gets stamped, the body-length ceiling, and the per-caller action map.
- `src/modules/notes/tests/unit/lifecycle.property.test.ts` — Property-based tests (using `fast-check`) for the note lifecycle in `src/modules/notes/domain/lifecycle.ts`. The lifecycle's event table is private, so the tests exercise only the public surface (`canApply`, `noteActionsFor`, `statusAfter`). They pin invariants that clients depend on. Runs are seeded, so a counterexample can be copied into an ordinary `it()`.
- `src/modules/notes/tests/unit/manifest.test.ts` — Unit tests for the notes module manifest. They check what the manifest exposes to the application: its name and mount path, the public webhook projection, the translatable fields, the image target key, the personal-data declaration, and its rate limits. The test file's header says these are the pieces `account` and `users` call without importing the notes module.
- `src/modules/notes/tests/unit/routes.test.ts` — Unit tests that pin the structure of the notes router: which endpoints are mounted, in what order, which are open versus guarded, and which handlers run before the controller. Whether a route is signed-in depends only on whether it sits below `router.use(getAuth, isAuth)`. A route typed in the wrong half of the file would look fine either way, so the assertions are positional.
- `src/modules/notes/tests/unit/schema-contract.test.ts` — Unit tests that pin down the contract of the note Mongoose schema (`noteSchema`): which fields are required, how `status` is constrained and defaulted, that `publishedAt` has no default, which compound index exists for an owner's note list, and that timestamps are enabled.
- `src/modules/notes/title-rule.ts` — Defines the note title validation rule in one place. The rule is shared by the two code paths that accept a title: the owner's own endpoint and the generic translator's path. Both apply the same trimming and bounds.

---
[[target-repo_INDEX|← target-repo index]]
