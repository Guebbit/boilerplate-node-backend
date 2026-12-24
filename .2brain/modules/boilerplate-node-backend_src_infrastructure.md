---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/
files: 22
updated: 2026-12-24T23:48:40.375607+00:00
---

# src/infrastructure/

## Purpose

`src/infrastructure/` holds the cross-cutting technical plumbing the rest of the API builds on. It has three areas: request-scoped internationalisation (i18n), security primitives (constant-time comparison, key derivation, encryption at rest, pseudonymisation, key rotation), and shared Express controller factories for common endpoint shapes. A small `object-guards.ts` holds generic value guards that have no better home.

## Key parts

- **`i18n/`**
  - `boot.ts` initialises the single global i18next instance. It is shared by `app.ts`, `scripts/ops/run-job.ts` and jest's global setup, and each caller passes in its own resolved locale directories.
  - `catalog.ts` locates dictionary files, merges the shared dictionary with per-module contributions, and produces the `resources` for `i18next.init()`.
  - `overrides.ts` overlays admin-edited copy from the database on top of the file baseline. It also tracks which registered languages are on or off.
  - `served.ts` is the in-memory list of languages the deployment serves, filled by the `overrides.ts` refresh. It is never read from Mongo during a request, and the fallback language is always served.
  - `context.ts` binds a per-language `t` with `getFixedT` and carries it through the async chain with `AsyncLocalStorage`. Work outside a request, such as queues, must call `runWithLocale`.
  - `config.ts` sets the default, fallback and supported locales and the overlay refresh interval, read from environment variables.
  - `locale-tag.ts` is the single definition of "same language tag". It is pure `Intl`, with no imports.
  - `index.ts` is the barrel. Code imports `t` and the other helpers from `@infrastructure/i18n`, never from `'i18next'`.
- **`security/`**
  - `constant-time.ts` is the one primitive for comparing secrets, and replaces `===` for those checks.
  - `subkey.ts` is the single HKDF entry point for purpose-bound subkeys. `pseudonymise.ts` builds keyed HMAC-SHA256 pseudonyms for log fields, rate-limit identities and idempotency fingerprints on top of it.
  - `versioned-secret.ts` is the shared AES-256-GCM encryption with a key-version stamp, so old rows stay readable after a rotation. `pii-encryption.ts` wraps it for GDPR-flagged PII with its own key (`NODE_PII_ENCRYPTION_KEY`). The TOTP and webhook-secret wrappers use the same code with different keys.
  - `reencrypt.ts` rewraps a collection's stored secrets onto the newest key so the old key can be retired.
  - `config.ts` declares the config slices these helpers read: the root secret and the PII key ring.
- **`surfaces/`** holds controller factories that each module calls once per entity.
  - `create-list-controller.ts` and `create-search-controller.ts` build the list and `GET`/`POST /x/search` handlers.
  - `create-item-controller.ts` builds the read-one handler. A malformed id gets the same 404 as an unknown one.
  - `create-update-controller.ts` builds PUT (replace) and PATCH (merge) over one pipeline.
  - `create-delete-controller.ts` builds the soft and hard delete pair.
  - `create-restore-controller.ts` builds `POST /x/:id/restore`, kept separate so `DELETE` stays safe to repeat.
- **`object-guards.ts`** holds small guards reused by i18n dictionary merging, locale key trees, HTTP request bodies and test factories.

## How it connects

- `src/infrastructure/config/` supplies the shared config system that `i18n/config.ts` and `security/config.ts` use. `config/fields.ts` also imports `i18n/locale-tag.ts`, which is why that file has no imports.
- `src/app/` (`app.ts`) boots i18n. `scripts/` (the ops job runner) and jest's global setup do the same, each resolving its own locale directories.
- `src/modules/notes/` is a consumer, as are the other feature modules. The documented sources say modules contribute their own dictionaries to the i18n catalog and call the `surfaces/` factories from their controller files.
- The other infrastructure siblings (`adapters/`, `http/`, `runtime/`) and `src/kernel/` appear in the dependency graph. The provided file descriptions don't say how they interact with these files, so none is claimed here.

## Where to start

- `i18n/index.ts`, then `i18n/context.ts`, to see how translation is meant to be used per request and why the global i18next instance is kept out of the request path.
- `security/versioned-secret.ts`, since PII, TOTP and webhook-secret encryption and the rotation flow in `reencrypt.ts` all build on it.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure["src/infrastructure/"]
    m_docs_understand["docs/understand/<br/>58 files"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>50 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_src["src/<br/>21 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>53 files"]
    m_src_infrastructure --- m_docs_understand
    m_src_infrastructure --- m_scenarios
    m_src_infrastructure --- m_scripts
    m_src_infrastructure --- m_scripts_contracts
    m_src_infrastructure --- m_scripts_docs
    m_src_infrastructure --- m_src
    m_src_infrastructure --- m_src_app
    m_src_infrastructure --- m_src_infrastructure_adapters
    m_src_infrastructure --- m_src_infrastructure_config
    m_src_infrastructure --- m_src_infrastructure_http
    m_src_infrastructure --- m_src_infrastructure_runtime
    m_src_infrastructure --- m_src_kernel
    m_src_infrastructure --- m_src_modules_notes
    style m_src_infrastructure stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_docs_understand|docs/understand/]] · [[boilerplate-node-backend_scenarios|scenarios/]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]]

## Files
- `src/infrastructure/i18n/boot.ts` — Brings up the single global i18next instance shared by every entry point: the real app boot (`app.ts`), the ops script `scripts/ops/run-job.ts` (rendering email copy outside the HTTP process), and jest's global setup (bound to `en`). Each caller works out where its locale directories live; this file only takes the resolved list and initializes i18next.
- `src/infrastructure/i18n/catalog.ts` — Defines where translations come from: locating dictionary files, merging the shared dictionary with per-module contributions, and producing the `resources` that `i18next.init()` receives at boot. It covers files only. The database overlay in `./overrides` layers on top of this output, in one direction. A project that changes where dictionaries live edits only this file.
- `src/infrastructure/i18n/config.ts` — Declares the locale configuration for a deployment: the default locale, the fallback locale, the set of supported languages, and how often the edited-copy overlay is refreshed. Values come from environment variables through the shared config system.
- `src/infrastructure/i18n/context.ts` — Request-scoped translation. `i18next`'s default export is one global instance with one active language, so overlapping requests in different languages would interleave. This file binds a `t` per language with `getFixedT` and carries it down the request's async chain with `AsyncLocalStorage`. Work outside that chain (queues, boot-time callbacks) must bind a locale explicitly with `runWithLocale`.
- `src/infrastructure/i18n/index.ts` — Request-scoped i18n barrel. Code should import `t` and the other i18n helpers from `@infrastructure/i18n` and never from `'i18next'` directly. i18next's default export is a single global instance with one active language, and this barrel keeps that global out of the request path (see `./context`). The file contains no logic of its own and only re-exports from sibling modules.
- `src/infrastructure/i18n/locale-tag.ts` — Defines the single notion of "the same language tag" for the API. BCP 47 compares tags case-blind, and the canonical spelling (`pt-BR`, `zh-Hant-TW`) is what the API stores, returns and uses to name dictionary files. The file is pure `Intl` with no imports, because `src/infrastructure/config/fields.ts` also reads it and that file sits near jest's global-setup import chain.
- `src/infrastructure/i18n/overrides.ts` — Implements the database overlay for i18n. It layers admin-edited copy on top of the deployed dictionaries from `./catalog`. It also tracks which registered languages are switched on or off, via `./served`. One refresh fills both, so the copy and the served-language list always come from the same read. Nothing here is awaited on the request path. Every refresh restores the file baseline before re-applying overrides. Only languages with a deployed dictionary file can be overridden.
- `src/infrastructure/i18n/served.ts` — Defines which languages the deployment currently serves, as the single list that negotiation, emails and stored snapshots all use. A language is served when it is switched on, either as a deployed dictionary file or as a registered row. The fallback language is always served. Switched-off languages are never selected, and the fallback language answers instead. The state is held in memory and filled by the database overlay's refresh in `./overrides`. It is never read from Mongo during a request. Until the first refresh lands the state is empty, so only the deployed files are served.
- `src/infrastructure/object-guards.ts` — Small, generic value guards and object helpers that have no more specific home. They are narrow enough that unrelated call sites (i18n dictionary merging, locale key trees, HTTP request bodies, test factories) would otherwise each hand-write the same one.
- `src/infrastructure/security/config.ts` — Declares the configuration slices that the security helpers read: the root secret for HMAC pseudonymisation and the key ring for PII field encryption. It keeps these definitions in one place using the shared config helpers.
- `src/infrastructure/security/constant-time.ts` — Provides the repo's single primitive for comparing secrets in constant time. Static-credential checks (metrics scraper token, api-key hash, webhook signature, 2FA code) are meant to use it instead of `===`, which leaks how many leading bytes matched through response timing.
- `src/infrastructure/security/pii-encryption.ts` — Field-level encryption for GDPR-flagged PII stored outside an account's own secrets (e.g. an address-book entry's fullName/street/city/zip/country/phone, or a user's own phone). It wraps the shared AES-256-GCM versioned-secret primitive, but uses a separate key (`NODE_PII_ENCRYPTION_KEY`). Rotating the PII key therefore never affects the TOTP key, and the rotation procedure itself is shared with the TOTP and webhook rings.
- `src/infrastructure/security/pseudonymise.ts` — Provides keyed pseudonymisation (HMAC-SHA256) for identifiers and secrets that must be comparable but not readable: log fields, rate-limit identities and the idempotency fingerprint. A keyed digest resists brute-forcing of guessable values, which a bare hash does not. Subkeys are HKDF-derived from one root secret, one per purpose.
- `src/infrastructure/security/reencrypt.ts` — Re-encrypts the stored secrets of one collection onto the newest key of their key ring, so a key rotation can retire the old key. Owning modules describe where their encrypted fields live. This file does the batching, rewrapping and writing, and nothing else re-encrypts an old row.
- `src/infrastructure/security/subkey.ts` — Provides the single HKDF entry point for deriving purpose-bound subkeys from a root secret. It exists so that one root secret never serves two purposes (NIST SP 800-57 §5.2). The `info` label provides the separation, and derived keys are cached.
- `src/infrastructure/security/versioned-secret.ts` — Shared AES-256-GCM encryption-at-rest for secrets that need key rotation. Each ciphertext is stamped with a version label (a fingerprint of the key that wrote it), so after a rotation old rows can still be decrypted with their original key while new writes use the newest key. The same code backs several wrappers (PII, TOTP via `NODE_TOTP_ENCRYPTION_KEY`, webhook secrets via `NODE_WEBHOOK_SECRET_ENCRYPTION_KEY`), differing only in key and purpose.
- `src/infrastructure/surfaces/create-delete-controller.ts` — Provides `createDeleteController`, a factory for the shared soft/hard delete handler used by every module that exposes a `DELETE /x/:id` and `DELETE /x/:id/hard` pair. Each module keeps its own `delete-<entity>.ts` controller file that makes one call to this factory, supplying only what differs per entity.
- `src/infrastructure/surfaces/create-item-controller.ts` — Provides a shared factory for "read-one" Express controllers. It fetches an entity by path id, answers 404 with a module-specific i18n key when nothing is found or the id is malformed, and serializes the row with an ETag otherwise. It exists so the decision that "a malformed id answers as an unknown one" has a single place in the codebase.
- `src/infrastructure/surfaces/create-list-controller.ts` — Provides `createListController`, a factory that builds the Express handler for a module's "list" endpoint. It implements the shared flow once: read query-string input, validate it against a schema, run the module's query, send the result, and map failures to a 500. It is kept separate from `createSearchController` because a search reads the request body first, while a list has no body to read.
- `src/infrastructure/surfaces/create-restore-controller.ts` — Provides a factory for the `POST /x/:id/restore` endpoint shared by every module whose `DELETE /x/:id` soft-deletes. Restore is a separate verb because DELETE must be safe to repeat (RFC 9110 §9.2.2), so a retried DELETE can never bring a record back.
- `src/infrastructure/surfaces/create-search-controller.ts` — Provides the shared controller shape for list-and-search modules that expose both `GET /x` and `POST /x/search` behind a single handler. It fixes the pipeline (read input, merge module-specific fields, validate, search, respond, catch errors) so each module supplies only its schema, an optional input overlay, and its search function.
- `src/infrastructure/surfaces/create-update-controller.ts` — Builds the shared update controllers for resources that accept both PUT (replace) and PATCH (merge). Both verbs run one pipeline (resolve id, decode, validate, update, respond). Only the front of it differs by verb. PUT fills omitted clearable fields with `null` and can null out stored map keys the body left out. PATCH validates against the patch schema and passes the body through.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
