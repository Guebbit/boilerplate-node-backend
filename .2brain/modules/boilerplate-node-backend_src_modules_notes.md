---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/notes/
files: 29
updated: 2026-12-29T05:34:03.047846+00:00
---

# src/modules/notes/

## Purpose

The `notes` module is a small, complete reference domain: notes with an owner and a draft → published → archived life. It is meant to be copied as the template when starting a new domain, and it anchors the core tests. It is designed to be standalone (it depends on no module and no module depends on it), though nothing enforces this. Everything the module needs, including its contracts, rules, and wiring, lives in this one directory, so deleting it removes its events, rules and webhooks from the app.

## Key parts

- **Manifest and public surface**
  - `module.ts` and `module.yaml` declare the module to the application. `module.ts` also lists `publicEvents`, which turn `note.published` into a public webhook.
  - `index.ts` is the barrel. Sibling modules may import only from it. It re-exports the service, domain rules, publish event and model types.
- **HTTP layer**
  - `routes.ts` is the route table. A single `router.use(getAuth, isAuthOrCredential)` splits it: routes above are public, routes below need sign-in (session, API key or personal token).
  - `presenter.ts` turns stored notes into the wire-shape `Note`. The service passes it `actions`, and the presenter never computes them.
  - `rate-limits.ts` defines the per-caller note-creation budget as Express middleware.
  - `title-rule.ts` is the single trim-and-bound rule for titles. A blank title gives a field-level 422.
  - The `controllers/` and `services/` subdirectories hold the handlers and business logic.
- **Domain and data**
  - `domain/` holds pure, I/O-free rules. `lifecycle.ts` declares the status transition table, which is fed to the generic `defineLifecycle` primitive. It also has the `publishedAt` stamping and body-length check.
  - `model.ts` is the Mongoose schema and the single collection definition. It also holds the wire-shape serialization transform.
  - `repository.ts` is the only data-access layer. It builds on the shared `createRepository` and adds scoped reads, erasure, conditional status moves, image and translation writes, and sitemap queries. Nothing outside the module imports it.
  - `sitemap.ts` lists published notes only.
- **Contracts (YAML fragments)**
  - `openapi.yaml` is the HTTP API contract, with error codes and the account-data-export section.
  - `asyncapi.domain-events.yaml` and `asyncapi.webhooks.yaml` are fragments merged into the shared AsyncAPI documents. They declare the `note.published` event and webhook.
  - `authorization.yaml` and `authorization-roles.yaml` declare the `Note` rules, rule sets and role grants. `npm run regenerate` merges them into generated shared files.
  - `frontend-links.yaml` declares named frontend routes.
  - `probes.ts` declares requests the OpenAPI contract cannot describe, for the generated client collection.
- **Rules and generated types**
  - `rules.yaml` lists the audit action names and analytics event names. `rules.schema.ts` is its schema and generation spec. `npm run regenerate` produces `rules.generated.ts` from it.
  - `audit.ts` and `analytics.ts` augment the app-wide audit-action and analytics-event unions. The only analytics event is `note_published`.
  - `events.ts` gives `note.published` a typed constant.
- **Config and observability**
  - `config.ts` declares and validates the module's env vars. The only one is the maximum body length. No other file reads `process.env`.
  - `metrics.ts` registers a Prometheus counter of notes created, as a signal of module usage.
- **Test support**
  - `factories.ts` builds a draft note with defaults. It is reachable at `@modules/notes/factories` but deliberately left out of the barrel, because it bypasses service rules.
  - `tests/factories.ts` persists those notes and adds assertion helpers. `tests/spec-world.ts` adds a stored note to the shared test-sweep "world".

## How it connects

The dependency graph links `notes` to these areas:

- **`controllers/` and `services/`** (inside the module) are the layers `routes.ts` and `index.ts` hook into. The service is the module's entry point to the repository and what the barrel exports.
- **`src/kernel/`** and **`src/infrastructure/persistence/`**. Evidence in this module points to shared primitives here: `defineLifecycle` and `createRepository`. Mongoose persistence underlies `model.ts` and `repository.ts`.
- **`src/infrastructure/http/`**. `routes.ts` and `rate-limits.ts` build Express routers and middleware, and `getAuth` and `isAuthOrCredential` are used there.
- **`src/infrastructure/config/`**. `config.ts` declares env vars in the project's centralized, validated style.
- **`src/infrastructure/observability/`**. `metrics.ts` registers its counter on the shared metrics registry.
- **`src/infrastructure/adapters/`**. `analytics.ts` augments the analytics port's name map, and `audit.ts` augments the audit action union.
- **`src/types/`** is where the app-wide unions are augmented through TypeScript module augmentation.
- **Repository root and `src/`**. The root holds the `shared/` contracts and rules and the `scripts/contracts/` bundler that the YAML fragments feed into. `src/` is the app that loads the module through its manifest.

The exact mapping of some graph edges to files is inferred from the file descriptions.

## Where to start

- `module.ts` shows everything the module registers with the app in one place.
- `domain/lifecycle.ts` is the core of the module's logic. It is pure and small, and it shows the draft/published/archived rules the rest of the module is built around.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_notes["src/modules/notes/"]
    m_src["src/<br/>10 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes_controllers["src/modules/notes/controllers/<br/>7 files"]
    m_src_modules_notes_services["src/modules/notes/services/<br/>7 files"]
    m_src_types["src/types/<br/>5 files"]
    m_src_modules_notes --- m_src
    m_src_modules_notes --- m_src_infrastructure_adapters
    m_src_modules_notes --- m_src_infrastructure_config
    m_src_modules_notes --- m_src_infrastructure_http
    m_src_modules_notes --- m_src_infrastructure_observability
    m_src_modules_notes --- m_src_infrastructure_persistence
    m_src_modules_notes --- m_src_kernel
    m_src_modules_notes --- m_src_modules_notes_controllers
    m_src_modules_notes --- m_src_modules_notes_services
    m_src_modules_notes --- m_src_types
    style m_src_modules_notes stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_notes_controllers|src/modules/notes/controllers/]] · [[boilerplate-node-backend_src_modules_notes_services|src/modules/notes/services/]] · [[boilerplate-node-backend_src_types|src/types/]]

## Files
- `src/modules/notes/analytics.ts` — Declares the analytics event names the `notes` module fires. It augments the analytics port's name map, so the app-wide event-name union grows when this module is enabled. The module doc says the one event here is `note_published`, fired when a publish lands. The file's own comment says to delete it if the module reports nothing to analytics, and to drop the `emitAnalyticsEvent` call too.
- `src/modules/notes/asyncapi.domain-events.yaml` — An AsyncAPI fragment (not a standalone document) declaring the domain events the note module emits. Per its header comment, it is merged into the `domain-events` section of `shared/contracts/asyncapi.domain-events.yaml` and is backend-only.
- `src/modules/notes/asyncapi.webhooks.yaml` — AsyncAPI fragment declaring the `notes` module's single outbound webhook event, `note.published`. It is not a standalone document: it refs `#/servers/subscriberEndpoint` and `#/components/schemas/WebhookHeaders`, which the main webhooks AsyncAPI document declares. The bundler merges it into the `webhooks` section only while the module exists, and `GET /webhooks/events` lists the event only while the module is registered. Deleting the module removes its events from the contract.
- `src/modules/notes/audit.ts` — Declares the audit actions the `notes` module emits. It adds them to the app-wide audit action union through TypeScript module augmentation, so the union only includes actions from modules that are enabled. The covered events are note create, update, status change, delete and cover change. They are listed in `rules.yaml`.
- `src/modules/notes/authorization-roles.yaml` — Declares which permission groups each role or audience holds from the notes module. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` by `npm run regenerate`. The authorization model is described in `docs/understand/authorization-model.md`.
- `src/modules/notes/authorization.yaml` — Declares the authorization rules and rule sets for the `notes` module. It defines which actions can be performed on the `Note` subject and bundles them into named sets that can be granted to roles. The file lives with the module, so deleting the module removes its rules and sets too.
- `src/modules/notes/config.ts` — Declares the environment variables the notes module reads, in one place, typed and validated at boot. Following the project convention noted in the file, no other file reads `process.env`. Here the only setting is the maximum length of a note body.
- `src/modules/notes/domain/index.ts` — Barrel file for the notes module's domain layer. The domain layer holds pure rules only. Lint guarantees it is free of Express, Mongoose and every tier. This file re-exports the status lifecycle and the two small facts that hang off it (published state and body length), so the rest of the module imports from `domain` instead of reaching into `lifecycle.ts`.
- `src/modules/notes/domain/lifecycle.ts` — Pure, I/O-free rules for a note's life: statuses draft, published and archived, the events that move between them, what actions a caller may take, and two small facts (when to stamp `publishedAt`, body-length check). The transition graph is declared once here as a table and fed to the generic `defineLifecycle` primitive, which checks it at load.
- `src/modules/notes/events.ts` — Declares the domain event names that the notes module emits. Currently this is a single event, `note.published`. The event itself is defined in `./asyncapi.domain-events.yaml`, and this file gives it a typed constant for use in code. Per the file's doc comment, `note.published` also becomes a public webhook through `publicEvents` in `module.ts`.
- `src/modules/notes/factories.ts` — Test and seed fixture builder for the notes module. It builds one draft note with every field defaulted, so callers only specify what matters to their case. It is reachable at `@modules/notes/factories` and is deliberately not exported from the module barrel, because it writes rows without going through the rules a service enforces.
- `src/modules/notes/frontend-links.yaml` — A YAML file that declares named frontend routes for the notes module. It gives other code a single place to look up URL patterns by key instead of hardcoding paths.
- `src/modules/notes/index.ts` — Public barrel of the `notes` module. It is the only surface sibling modules may import from, and it re-exports the note service, its domain rules, and the publish event, plus the model's types.
- `src/modules/notes/metrics.ts` — Declares the Prometheus counters owned by the notes module and registers them on the shared metrics registry. Currently it holds a single counter that tracks how many notes have been created, which is used as a signal of whether the module is being used at all.
- `src/modules/notes/model.ts` — Defines the Mongoose schema, model and document types for a note (owner, status, optional cover images) and the wire-shape serialization transform shared by the repository and presenter. It is the notes module's single collection definition.
- `src/modules/notes/module.ts` — Declares the `notes` module's manifest, the single object that tells the application everything this module needs. Notes are small items with an owner and a draft, published, archived life. The module is meant to be copied as the template for new domains and anchors the core tests. It is designed to stay standalone: it depends on no module, and no module depends on it. Nothing enforces this.
- `src/modules/notes/module.yaml` — Declarative manifest for the `notes` module. Its summary calls it the module to copy when starting a new domain, and the anchor of the core tests: a small note with a draft, published, archived life. It should stay standalone (no dependency in either direction) and should not change shape lightly.
- `src/modules/notes/openapi.yaml` — OpenAPI 3.1 contract (v0.1.0) for the `notes` module. It describes the Notes HTTP API, the module's error codes, and the module's section of the account data export. The module is described as the small, complete reference domain to copy when starting a new one, and as the anchor of the core tests. It is standalone: it depends on no module, and no module depends on it.
- `src/modules/notes/presenter.ts` — Converts stored note data into the wire-shape `Note` declared by `openapi.yaml`, so every read and write returns the same thing. The only field a document cannot supply is `actions`. The caller's service decides it and passes it in; this file never computes it.
- `src/modules/notes/probes.ts` — Declares the notes module's probe collection: requests the OpenAPI contract cannot describe, which the generated API client collection runs as probes. The definition of a probe is owned by `scripts/contracts/client-collections-bundle.ts`. The file is marked for deletion once every refusal the module has is reachable from its contract. See `scripts/contracts/fragments.ts`.
- `src/modules/notes/rate-limits.ts` — Declares the notes module's rate-limit budgets as data and turns them into Express middleware. It currently defines a single budget: how many notes one caller may create per window. The file is marked as deletable if the module needs no budget (and its route mount).
- `src/modules/notes/repository.ts` — The notes module's only data-access layer for the notes collection. It builds on the shared `createRepository` factory (CRUD and search) and adds the note-specific operations the collection needs: scoped reads, user-wide erasure, conditional status moves, image and translation writes, and sitemap queries. Per the file's header, nothing outside the module imports it. The module's service files are the entry point.
- `src/modules/notes/routes.ts` — The route table for the notes module. It builds an Express `Router` that maps note endpoints to controllers and attaches the middleware each one needs. A single `router.use(getAuth, isAuthOrCredential)` splits the file in two. Routes above it are public and routes below it require sign-in. Sign-in can be a session, an API key or a personal token. Which half a route belongs to depends only on where it is written.
- `src/modules/notes/rules.schema.ts` — Declares the schema of the notes module's `rules.yaml` and the spec for what `npm run regenerate` produces from it. `rules.yaml` holds the module's audit action names and analytics event names as data, which the PHP twin also copies. The "Here" part of the module doc says the file covers the note's two lists.
- `src/modules/notes/rules.yaml` — Declares the note module's audit action names and analytics event names, each with a description. It is a source list for code generation, not a runtime config. Per the header comment, `npm run regenerate` turns it into a generated TypeScript file (`rules.generated.ts`, named in the comment). The generated strings type the app-wide `AuditActionMap` / `AnalyticsEventMap` unions. Loading the list at runtime would widen those types to `string`.
- `src/modules/notes/sitemap.ts` — Defines the notes module's sitemap source: the list of public note pages that search engines may find. Only published notes are listed. Drafts and archived notes have no public page, so they are left out.
- `src/modules/notes/tests/factories.ts` — Test helpers for the notes module that touch the test database. The pure builder (`makeNote`) lives in `src/modules/notes/factories.ts`, which the demo seed is built from. This file only persists what that builder returns and adds small read/write helpers for assertions.
- `src/modules/notes/tests/spec-world.ts` — Declares what the `notes` module contributes to the shared "world" used by the test sweeps: a stored note that gets created for request paths that refer to one. The module's own header points to `docs/understand/modules-template.md`, which covers cleaning up by hand when a module is removed.
- `src/modules/notes/title-rule.ts` — Defines the single validation/normalization rule for a note's title, so every entry point that accepts a title applies the same logic. The title is bounded as the API contract bounds it and trimmed first, so a whitespace-only title like `"   "` is rejected as a field-level 422 instead of being stored as a blank value.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
