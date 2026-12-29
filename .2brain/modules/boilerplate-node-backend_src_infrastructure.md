---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/
files: 37
updated: 2026-12-29T06:48:27.108500+00:00
---

# src/infrastructure/

## Purpose

`src/infrastructure/` holds the cross-cutting technical foundations that feature modules build on. It covers internationalisation, process runtime (config, database, telemetry, readiness and shutdown), security primitives (hashing, encryption, pseudonymisation), and shared Express controller factories. It contains no business logic. Feature modules import it to avoid re-implementing the same plumbing.

## Key parts

- **`i18n/`**: Request-scoped translation and locale handling.
  - `boot.ts` initialises the single global i18next instance. `catalog.ts` finds and merges dictionary files into `resources`.
  - `context.ts` binds a per-language `t` through `AsyncLocalStorage`, so overlapping requests don't interleave languages. `index.ts` is the barrel that code imports from instead of `'i18next'`.
  - `overrides.ts` overlays admin-edited copy from the database. `served.ts` is the in-memory answer to which languages are served.
  - `config.ts` declares locale configuration. `locale-tag.ts` canonicalises BCP 47 tags. `long-utc-date-time.ts` is the shared email date formatter.
- **`runtime/`**: Process lifecycle and operational plumbing.
  - `config.ts` declares environment, logging, listen address, MongoDB and tracing settings, and defines what counts as a "relaxed" environment.
  - `database.ts` owns the Mongoose connection (retry/backoff, monitoring, shutdown). `mongoose-boot.ts` and `mongoose-defaults.ts` apply schema-time globals before any model loads.
  - `readiness.ts` holds the state behind `GET /readyz`. `server-lifecycle.ts` sequences graceful shutdown under a deadline. `settle.ts` waits out in-flight work with a ceiling.
  - `otel-sdk.ts` bootstraps OpenTelemetry, including URL redaction and IP pseudonymisation. `span-scrub.ts` strips error text from foreign spans before export.
  - `busy.ts` defines `ServiceBusyError` (a 503 with `Retry-After`). `after-commit.ts` logs failures in post-commit work instead of surfacing them. `provider-registry.ts` is a generic name-to-implementation registry for pluggable providers.
- **`security/`**: Credential and secret handling.
  - `constant-time.ts` is the constant-time comparison.
  - `hash-token.ts` is the single token digest. `opaque-credential.ts` is the generic mint/parse/verify half of long-lived credentials such as `sk_…` and `pat_…`.
  - `subkey.ts` does HKDF derivation. `pseudonymise.ts` does keyed HMAC pseudonymisation.
  - `versioned-secret.ts` does AES-256-GCM with rotatable key rings. `pii-encryption.ts` applies it under its own PII key ring. `reencrypt.ts` moves a collection's stored secrets onto the newest key. `config.ts` declares the secret and key-ring config.
- **`surfaces/`**: Express controller factories for CRUD endpoints: list, search, read-one, update (PUT/PATCH), soft/hard delete, and restore. Each module supplies only what differs per entity.
- **`object-guards.ts`**: Small shared value guards and object helpers.

## How it connects

- **Sibling infrastructure modules** (`config/`, `adapters/`, `http/`, `observability/`, `persistence/`): `security/config.ts` builds on the shared config infrastructure (`defineConfig` and field builders). `i18n/locale-tag.ts` is read by `infrastructure/config/fields.ts`. `runtime/config.ts` and `mongoose-defaults.ts` keep their imports minimal because `adapters/logger.ts` sits on jest's `globalSetup` import chain. `ServiceBusyError` is placed in `runtime/` so an adapter can throw it and the HTTP layer can recognise it without importing each other. `server-lifecycle.ts` calls the stop functions that each adapter exposes. The controller factories lean on the shared HTTP input and error handling.
- **`src/modules/*`** (users, account, api-keys, personal-tokens, webhooks, notes, audit-logs, locales and others): feature modules consume the controller factories, the security helpers (token hashing, opaque credentials, PII encryption, pseudonymisation), and the i18n `t`. Modules such as `locales` work with the i18n override and served-language state. Each module supplies its own credential prefixes, key-ring owners and entity-specific specs.
- **`src/app/`, `scripts/` and the repository root**: these are entry points. They call `i18n/boot.ts` and the Mongoose boot modules, and they use the database lifecycle. Ops scripts can render email copy by using the same i18n boot outside the HTTP process.
- **`src/kernel/`**: it is listed as a dependency, but the supplied evidence doesn't show how the two interact.

## Where to start

- `src/infrastructure/runtime/server-lifecycle.ts`: shows how the process boots and stops, and which adapters and runtime pieces are involved.
- `src/infrastructure/i18n/context.ts`: explains the request-scoped `t` design, which is the main rule for using i18n here. Then read `surfaces/create-search-controller.ts` to see how a controller factory is shaped.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure["src/infrastructure/"]
    m_scripts["scripts/<br/>77 files"]
    m_scripts_contracts["scripts/contracts/<br/>49 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules["src/modules/<br/>15 files"]
    m_src_modules_access["src/modules/access/<br/>18 files"]
    m_src_modules_account["src/modules/account/<br/>70 files"]
    m_src_modules_account_controllers["src/modules/account/controllers/<br/>44 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>38 files"]
    m_src_infrastructure --- m_scripts
    m_src_infrastructure --- m_scripts_contracts
    m_src_infrastructure --- m_scripts_docs
    m_src_infrastructure --- m_src_app
    m_src_infrastructure --- m_src_infrastructure_adapters
    m_src_infrastructure --- m_src_infrastructure_config
    m_src_infrastructure --- m_src_infrastructure_http
    m_src_infrastructure --- m_src_infrastructure_observability
    m_src_infrastructure --- m_src_infrastructure_persistence
    m_src_infrastructure --- m_src_kernel
    m_src_infrastructure --- m_src_modules
    m_src_infrastructure --- m_src_modules_access
    m_src_infrastructure --- m_src_modules_account
    m_src_infrastructure --- m_src_modules_account_controllers
    m_src_infrastructure --- m_src_modules_account_services
    style m_src_infrastructure stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules|src/modules/]] · [[boilerplate-node-backend_src_modules_access|src/modules/access/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_account_controllers|src/modules/account/controllers/]] · … and 12 more

## Files
- `src/infrastructure/i18n/boot.ts` — Brings up the single global i18next instance shared by every entry point: the real app boot, ops scripts that render email copy outside the HTTP process, and jest's global setup. Each caller decides how it locates its locale directories and passes the resolved list in. This file only registers them and initializes i18next.
- `src/infrastructure/i18n/catalog.ts` — Defines where translations come from: it finds dictionary files, merges them per module, and builds the `resources` object that `i18next.init()` receives at boot. It handles files only. The database overlay in `./overrides` layers on top of this module's output, and the dependency runs one way. A project that moves its dictionaries edits only this file.
- `src/infrastructure/i18n/config.ts` — Declares the deployment's locale configuration: the default locale, the fallback locale, the set of supported languages, and how often the edited-copy overlay is refreshed. It exposes these as a single typed config object built from environment variables.
- `src/infrastructure/i18n/context.ts` — Provides request-scoped translation. `i18next`'s default export is a single global instance with one active language, so overlapping requests in different languages would interleave. This file binds a `t` per language with `getFixedT` and carries it down the request's async chain with `AsyncLocalStorage`. Out-of-band work (queues, boot-time callbacks) is outside that chain and must bind a locale explicitly with `runWithLocale`.
- `src/infrastructure/i18n/index.ts` — Request-scoped i18n barrel. Code imports `t` and the other i18n helpers from `@infrastructure/i18n` and never from `'i18next'` directly. i18next's default export is one global instance with one active language, and this barrel keeps that global out of the request path (see `./context`). It is not a general module barrel: a re-export that nothing imports gets removed.
- `src/infrastructure/i18n/locale-tag.ts` — Defines what "the same language tag" means for the API. BCP 47 tags compare case-blind, and the canonical spelling (`pt-BR`, `zh-Hant-TW`) is what the API stores, returns and uses to name dictionary files. The module is pure `Intl` with no imports, because `infrastructure/config/fields.ts` also reads it and that file sits near jest's global-setup import chain.
- `src/infrastructure/i18n/long-utc-date-time.ts` — Provides a single formatter for printing a moment in emails, so a date reads the same in every module's mail instead of appearing in the server's zone in one and in UTC in another. It prints date, time and the UTC zone name, because an expiry or purge date is usually a specific minute and a bare date would read as later than the real end.
- `src/infrastructure/i18n/overrides.ts` — This file holds the database overlay for i18n. Admin-edited copy is layered on top of the deployed dictionaries in `./catalog`. The same overlay also says which registered languages are switched on or off (`./served`). A single provider call fills both, so the copy and the served-language list always come from the same read. Nothing here is awaited on the request path. Only languages that have a deployed dictionary file can be overridden.
- `src/infrastructure/i18n/served.ts` — Holds the single, in-memory answer to "which languages does this deployment serve right now?", so negotiation, emails and stored snapshots all agree. A language is served if it is switched on (a deployed dictionary file or a registered row), and the fallback language is always served. A switched-off language is never selected. Requests answer in the fallback language instead. The state is filled by the database overlay's refresh (`./overrides`) and is never read from Mongo during a request. Until the first refresh it is empty, so only the deployed files are served.
- `src/infrastructure/object-guards.ts` — Small, generic value guards and object helpers that have no better home. Unrelated call sites (i18n dictionary merging, locale key trees, HTTP request bodies, test factories) would otherwise each hand-write the same helper, so they are shared here.
- `src/infrastructure/runtime/after-commit.ts` — Provides a helper for work that runs after a write has been committed (for example an audit row, an image hand-off, or a file removal). The write is already true, so a failure in these steps must not become an error response. The helper logs the failure and lets the caller carry on.
- `src/infrastructure/runtime/busy.ts` — Defines `ServiceBusyError`, the single error for "the server is working at its limit and will not queue this request", which happens when a bounded queue is full. It is answered as a 503 with a `Retry-After` hint, the same response as an unreachable dependency or a query killed at its time limit. The server is temporarily unable. The request itself is not refused (RFC 9110 §15.6.4). The file sits under `runtime/` so an adapter can throw the error and the HTTP layer can recognise it without either importing the other.
- `src/infrastructure/runtime/config.ts` — Declares the process's own configuration: which environment it runs in, how it names and logs itself, where it listens, where its MongoDB is, and its tracing settings. It also provides the single definition of "relaxed" (non-deployment) environments that safety behaviours key off. It uses relative imports only, because `adapters/logger.ts` sits on jest's `globalSetup` import chain, where the `@infrastructure` alias doesn't resolve.
- `src/infrastructure/runtime/database.ts` — Owns the MongoDB connection lifecycle through the Mongoose singleton. It configures Mongoose globals, connects with retry and backoff, enables command monitoring, logs connection loss and recovery, and shuts the connection down. The web server, workers and scheduled-job scripts all share this one connection path. The demo profile's snapshot machinery lives elsewhere, in `scenarios/support/database-snapshot.ts`.
- `src/infrastructure/runtime/mongoose-boot.ts` — A side-effect-only module that applies the Mongoose defaults at startup. Entry points import it as their first project import, so the defaults are set before any model module is evaluated. A call placed after the imports would be too late, because ES imports are hoisted above it.
- `src/infrastructure/runtime/mongoose-defaults.ts` — Sets Mongoose global options that are frozen when a schema is built, so they must be applied before any model module loads. The file imports only `mongoose` (no other project modules) because it sits on the first import line of every entry point.
- `src/infrastructure/runtime/otel-sdk.ts` — Bootstraps the OpenTelemetry Node SDK for the app. It must be imported before `serve` loads the libraries it instruments (express, http, the models, redis), because the instrumentation packages patch those modules when `sdk.start()` runs. The file also holds the privacy and security logic for spans: URL redaction, trace-context handling for a public API, and IP pseudonymisation.
- `src/infrastructure/runtime/provider-registry.ts` — A tiny generic "name in, implementation out" registry used as a common seam for antibot, analytics, OAuth and similar pluggable providers. It only stores and looks up. Whether an unknown name throws or resolves to `undefined` is left to each caller.
- `src/infrastructure/runtime/readiness.ts` — Holds the process-level state that `GET /readyz` reads. That state is whether the process has finished booting, whether it has started draining for shutdown, and whether the database connection is live. It is separate from `server-lifecycle.ts`, which sequences the stop steps but exposes no queryable state. This file is the synchronous read side for HTTP handlers. Its only I/O is reading a Mongoose property.
- `src/infrastructure/runtime/server-lifecycle.ts` — Orchestrates graceful shutdown and failed-boot handling. It sequences the stop calls that each infrastructure adapter already exposes, closes the HTTP server first and then tears down infra in a fixed order, under a deadline so a stuck teardown cannot hang the process. It does not know how any individual adapter stops.
- `src/infrastructure/runtime/settle.ts` — Provides a single helper for waiting out in-flight work during shutdown, with a time ceiling. Adapters that must not exit mid-task (queue handlers, renders) share it, so hung work cannot hold shutdown hostage.
- `src/infrastructure/runtime/span-scrub.ts` — A span exporter wrapper that keeps an error's type but drops its text on spans recorded by other libraries (e.g. the Mongoose instrumentation, which puts `err.message` on the span status and the exception event). It sits as the last step before a span leaves the process, because an instrumentation's own options can't suppress this, and a Collector processor only protects deployments that run ours.
- `src/infrastructure/security/config.ts` — Declares the configuration slices that the security helpers read: the root secret for HMAC pseudonymisation and the key ring for PII field encryption. It uses `defineConfig` and the field builders from the shared config infrastructure.
- `src/infrastructure/security/constant-time.ts` — Provides the repo's single constant-time string comparison primitive. Any check of a static credential (shared key, credential hash, signature, one-time code) is meant to use it instead of `===`, which leaks how many leading bytes matched through response timing.
- `src/infrastructure/security/hash-token.ts` — Provides the single digest function used to store and look up every credential-like token: session ids, refresh tokens, one-time links and API keys. It is a leaf module with no project imports, so any module can hash a token without depending on a sibling module.
- `src/infrastructure/security/opaque-credential.ts` — The generic half of a long-lived opaque credential (e.g. `sk_…`, `pat_…`). It mints credentials, parses them by position, verifies their digest, and computes the one-year ceiling on their life. Each credential module supplies its own prefix and keeps its own row and names.
- `src/infrastructure/security/pii-encryption.ts` — Field-level encryption for personal text that a module chooses to encrypt, such as a phone number. It uses the same AES-256-GCM primitive as every other encrypted value (`versioned-secret.ts`), but under its own key ring (`NODE_PII_ENCRYPTION_KEY`). Rotating this key therefore never affects other encrypted values. The rotation procedure is the same for every ring.
- `src/infrastructure/security/pseudonymise.ts` — Provides keyed pseudonymisation of identifiers and secrets that must stay comparable but not readable: log fields, rate-limit identities and the idempotency fingerprint. It uses HMAC-SHA256 under a per-purpose subkey that is HKDF-derived from a single root secret. A bare hash of a guessable value can be brute-forced, but a keyed one cannot be without the key.
- `src/infrastructure/security/reencrypt.ts` — Re-encrypts the stored secrets of one collection onto the newest key of their key ring, so a key rotation can retire the old key. Nothing else re-encrypts an old row. Each owning module describes where its encrypted fields are. This file does the batching, rewrapping and writing.
- `src/infrastructure/security/subkey.ts` — Single entry point for HKDF key derivation. It derives a purpose-bound 32-byte subkey from a root secret and caches the result. This keeps one root secret from serving two purposes (NIST SP 800-57 §5.2), with the `info` label providing the separation.
- `src/infrastructure/security/versioned-secret.ts` — Provides AES-256-GCM encryption at rest for secrets, with a version label stamped on each ciphertext so keys can be rotated. New values are encrypted with the newest key in a "ring". Old values are decrypted with the key that wrote them. Each caller supplies its own ring and purpose label, so the crypto lives in one place and no derived key is used for two purposes.
- `src/infrastructure/surfaces/create-delete-controller.ts` — Provides `createDeleteController`, a factory for the soft/hard delete endpoints (`DELETE /x/:id` and `DELETE /x/:id/hard`) shared across modules. Each module keeps a small `delete-<entity>.ts` file that makes one call to this factory and supplies only what differs per entity: its name, its service call and its not-found key.
- `src/infrastructure/surfaces/create-item-controller.ts` — Provides a shared factory for the "read-one" Express controller: fetch an entity by path id, answer 404 with the module's own i18n key when nothing is found or when the id is malformed, and route any other failure through the shared database-error handling. It exists so that "a malformed id answers as an unknown one" is decided once for the API's contract rather than inline in each module.
- `src/infrastructure/surfaces/create-list-controller.ts` — A factory that builds the standard paged-list Express controller once, so each module only supplies what differs per entity. The flow is: read the query-string input (`readInput` with `surface: 'list'`), validate it against a Zod schema, run the module's query, send the result, and handle errors. It is a sibling of `createSearchController`. The two are kept separate because a search reads the body first (so one controller can serve `GET /x` and `POST /x/search`), while a list has no body.
- `src/infrastructure/surfaces/create-restore-controller.ts` — Provides a shared factory for the `POST /x/:id/restore` endpoint, which undoes a soft-delete. Restore is a separate verb because `DELETE` must be safe to repeat (RFC 9110 §9.2.2), so a retried `DELETE` can never bring a record back. Any module whose `DELETE /x/:id` soft-deletes can use it.
- `src/infrastructure/surfaces/create-search-controller.ts` — Provides the shared controller shape for list-and-search modules, where each module exposes `GET /x` and `POST /x/search` behind a single handler. The pipeline is: read the input, optionally overlay module-specific fields, validate against the module's schema, run the search, and send a success response. Only the extra query fields and the search itself differ per module.
- `src/infrastructure/surfaces/create-update-controller.ts` — Provides the shared update controller for resources that accept both PUT (replace) and PATCH (merge). Both verbs run one pipeline. Only the front of it differs: the body schema, and whether omitted fields are filled with `null`. Each module supplies a spec describing what is entity-specific.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
