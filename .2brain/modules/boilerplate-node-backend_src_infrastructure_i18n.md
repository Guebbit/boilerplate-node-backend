---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/i18n/
files: 8
updated: 2026-12-29T05:32:40.575050+00:00
---

# src/infrastructure/i18n/

## Purpose

This module handles internationalization for the backend. It decides where translations come from, boots the single global i18next instance, and gives request code a per-request `t` bound to the right language. It also keeps an in-memory view of which languages the deployment serves. That view includes copy that admins edit in the database. Code imports `t` from `@infrastructure/i18n` and never from `'i18next'` directly.

## Key parts

- **Configuration and language identity**
  - `config.ts` declares the default locale, fallback locale, supported languages and the overlay refresh interval. The values come from environment variables through the shared config system.
  - `locale-tag.ts` defines what counts as "the same language tag". It compares BCP 47 tags case-blind and gives the canonical spelling (e.g. `pt-BR`), which is also used to name dictionary files. It uses only `Intl` and has no imports, because `infrastructure/config/fields.ts` also reads it and that file sits near jest's global-setup import chain.
- **Translation sources**
  - `catalog.ts` finds dictionary files, merges them per module and produces the resources passed to `i18next.init()`. It only reads files. A project that moves its dictionaries edits only this file.
  - `boot.ts` takes a resolved list of locale directories and initializes the global i18next instance. It is shared by the app boot (`app.ts`), `scripts/ops/run-job.ts` and jest's global setup (bound to `en`). Each caller works out its own locale directories.
- **Runtime layers**
  - `overrides.ts` is the database overlay. It layers admin-edited copy over the deployed files and lets registered languages be switched on or off. One refresh loads both, and nothing is awaited on the request path. Only a language with a deployed dictionary file can be overridden.
  - `served.ts` is the in-memory answer to "which languages are served right now?" for negotiation, emails and stored snapshots. The fallback language is always served, and a switched-off language is never selected. The overlay refresh fills it. Until the first refresh lands, only the deployed files are served.
  - `context.ts` provides request-scoped translation. It binds a `t` per language with `getFixedT` and carries it down the async chain with `AsyncLocalStorage`. This stops overlapping requests in different languages from interleaving on the global instance. Out-of-band work such as queues and boot-time callbacks must call `runWithLocale` explicitly.
- **Barrel**
  - `index.ts` re-exports the catalog, locale-tag helpers, overrides, served-language logic, request context and boot.

## How it connects

- `config.ts` reads its values through `src/infrastructure/config/`. That module's `fields.ts` also reads `locale-tag.ts`, which is why `locale-tag.ts` has no imports.
- The module is booted from `src/app/` (`app.ts`), from the ops script `scripts/ops/run-job.ts` (rendering email copy outside the HTTP process) and from jest's global setup.
- It is connected to `src/infrastructure/http/`, which handles requests, and to `src/infrastructure/runtime/`, `adapters/` and `surfaces/`. The `served.ts` description says the served-language state is shared by negotiation, emails and stored snapshots.
- The notes `controllers/` and `services/` are listed as connected, so they use the request-scoped `t` from the barrel.
- `overrides.ts` stores admin-edited copy and language switches in the database, which the module description names as Mongo. Requests never read it directly.

## Where to start

- `index.ts` shows the public surface and the rule to import `t` from the barrel rather than `'i18next'`.
- `context.ts` explains why request-scoped translation exists. Read it next to understand `AsyncLocalStorage` and when `runWithLocale` is needed.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_i18n["src/infrastructure/i18n/"]
    m_src["src/<br/>10 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_infrastructure_surfaces["src/infrastructure/surfaces/<br/>6 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes_controllers["src/modules/notes/controllers/<br/>7 files"]
    m_src_modules_notes_services["src/modules/notes/services/<br/>7 files"]
    m_src_infrastructure_i18n --- m_src
    m_src_infrastructure_i18n --- m_src_app
    m_src_infrastructure_i18n --- m_src_infrastructure_adapters
    m_src_infrastructure_i18n --- m_src_infrastructure_config
    m_src_infrastructure_i18n --- m_src_infrastructure_http
    m_src_infrastructure_i18n --- m_src_infrastructure_runtime
    m_src_infrastructure_i18n --- m_src_infrastructure_surfaces
    m_src_infrastructure_i18n --- m_src_kernel
    m_src_infrastructure_i18n --- m_src_modules_notes_controllers
    m_src_infrastructure_i18n --- m_src_modules_notes_services
    style m_src_infrastructure_i18n stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_infrastructure_surfaces|src/infrastructure/surfaces/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_notes_controllers|src/modules/notes/controllers/]] · [[boilerplate-node-backend_src_modules_notes_services|src/modules/notes/services/]]

## Files
- `src/infrastructure/i18n/boot.ts` — Brings up the single global i18next instance shared by every entry point: the real app boot (`app.ts`), the ops script `scripts/ops/run-job.ts` (rendering email copy outside the HTTP process), and jest's global setup (bound to `en`). Each caller works out where its locale directories live; this file only takes the resolved list and initializes i18next.
- `src/infrastructure/i18n/catalog.ts` — Defines where translations come from: it finds dictionary files, merges them per module, and produces the resources `i18next.init()` receives at boot. It reads files only. The database overlay in `./overrides` layers on top of this output and never feeds back into it. A project that moves its dictionaries edits only this file.
- `src/infrastructure/i18n/config.ts` — Declares the locale configuration for a deployment: the default locale, the fallback locale, the set of supported languages, and how often the edited-copy overlay is refreshed. Values come from environment variables through the shared config system.
- `src/infrastructure/i18n/context.ts` — Provides request-scoped translation. `i18next`'s default export is a single global instance with one active language, so overlapping requests in different languages would interleave. This file binds a `t` per language with `getFixedT` and carries it down the request's async chain with `AsyncLocalStorage`. Out-of-band work (queues, boot-time callbacks) is outside that chain and must bind a locale explicitly with `runWithLocale`.
- `src/infrastructure/i18n/index.ts` — Request-scoped i18n barrel. Code imports `t` from `@infrastructure/i18n` and never from `'i18next'` directly. i18next's default export is one global instance with one active language, and this barrel keeps that global out of the request path (see `./context`). It re-exports the catalog, locale-tag helpers, admin overrides, served-language logic, per-request context and boot.
- `src/infrastructure/i18n/locale-tag.ts` — Defines what "the same language tag" means in this codebase. BCP 47 tags compare case-blind, and the canonical spelling (`pt-BR`, `zh-Hant-TW`) is the form the API stores, returns and uses to name its dictionary files. The module uses only `Intl` and has no imports, because `infrastructure/config/fields.ts` also reads it and that file sits near jest's global-setup import chain.
- `src/infrastructure/i18n/overrides.ts` — Implements the database overlay for i18n. Admin-edited copy is layered on top of the deployed dictionary files, and registered languages can be switched on or off. A single refresh loads both, so the copy and the served-language list always come from the same read. Nothing here is awaited on the request path. Only a language with a deployed dictionary file can be overridden.
- `src/infrastructure/i18n/served.ts` — Holds the single, in-memory answer to "which languages does this deployment serve right now?" that every part of a request shares: negotiation, emails and stored snapshots. A language is served if it is switched on (a deployed dictionary file or a registered row). The fallback language is always served. A switched-off language is never selected, and the fallback language answers instead. The state is filled by the database overlay's refresh (`./overrides`) and never read from Mongo during a request. Until the first refresh lands it is empty, so only the deployed files are served.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
