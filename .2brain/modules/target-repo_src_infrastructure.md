---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/infrastructure/
files: 22
updated: 2026-12-19T04:55:17.018946+00:00
---

# src/infrastructure/

## Purpose

`src/infrastructure/` holds the cross-cutting technical plumbing that feature modules build on. It covers internationalisation (dictionary loading, per-request translation, an admin-editable database overlay, and the list of served languages). It also covers security primitives (encryption at rest with key rotation, keyed pseudonymisation, constant-time comparison) and shared Express controller factories for common endpoint shapes. A small `object-guards.ts` holds generic helpers that fit nowhere else.

## Key parts

- **`i18n/`: translation**
  - `boot.ts` initialises the single global i18next instance. It is shared by the app boot, `scripts/ops/run-job.ts` and jest's global setup. Each caller passes in its own resolved locale directories.
  - `catalog.ts` finds and merges dictionary files per locale into the `resources` that i18next receives. It only reads files.
  - `config.ts` declares the default and fallback locales, the supported languages and the overlay refresh interval, all from environment variables.
  - `context.ts` provides request-scoped `t`. It binds a language with `getFixedT` and carries it through the async chain with `AsyncLocalStorage`. Queue and boot-time work must call `runWithLocale` explicitly.
  - `index.ts` is the barrel. Code imports from `@infrastructure/i18n` and never from `'i18next'` directly.
  - `locale-tag.ts` defines the canonical BCP 47 spelling and case-blind comparison. It is pure `Intl` with no imports, because `config/fields.ts` also reads it.
  - `overrides.ts` is the database overlay of admin-edited copy and language on/off switches. One refresh fills both, and nothing is awaited on the request path.
  - `served.ts` is the in-memory answer to "which languages are served now?". The overlay refresh fills it. Until the first refresh lands, only the deployed files are served, and the fallback language is always served.
- **`security/`: secrets and PII**
  - `versioned-secret.ts` is the shared AES-256-GCM primitive. Each ciphertext carries a key-fingerprint version label so old rows still decrypt after a rotation.
  - `pii-encryption.ts` wraps that primitive for GDPR-flagged PII, using its own key (`NODE_PII_ENCRYPTION_KEY`). The TOTP and webhook secrets use the same primitive with their own keys.
  - `reencrypt.ts` rewraps a collection's stored secrets onto the newest key so an old key can be retired. Owning modules describe where their encrypted fields live.
  - `pseudonymise.ts` provides HMAC-SHA256 pseudonyms for log fields, rate-limit identities and idempotency fingerprints. `subkey.ts` is the single HKDF entry point that derives a subkey per purpose from one root secret.
  - `constant-time.ts` is the repo's primitive for comparing secrets. It replaces `===` for credential checks.
  - `config.ts` declares the config slices these helpers read: the root secret and the PII key ring.
- **`surfaces/`: controller factories**
  - `create-list-controller.ts`, `create-search-controller.ts`, `create-item-controller.ts`, `create-update-controller.ts` (PUT and PATCH), `create-delete-controller.ts` (soft and hard delete) and `create-restore-controller.ts`.
  - Each module's own controller file calls one of these factories and supplies only what differs per entity: a schema, a query or search function, or an i18n key.
- **`object-guards.ts`** holds small shared value guards. Callers include i18n dictionary merging, locale key trees, HTTP request bodies and test factories.

## How it connects

- **`config/`**: i18n's `config.ts` and the security config slices are built on the shared config system. `config/fields.ts` imports `i18n/locale-tag.ts` directly, which is why that file has no imports.
- **`app/` and `scripts/`**: `app.ts` and `scripts/ops/run-job.ts` both call `i18n/boot.ts`, and jest's global setup does too (bound to `en`). `scripts/` also appears in the dependency list.
- **`modules/notes/`**: feature modules use the controller factories in `surfaces/`, the `t` from `@infrastructure/i18n`, and the security helpers. The graph links this module to `modules/notes/`.
- **`http/`, `adapters/`, `runtime/`, `kernel/`**: these are linked in the dependency graph. The controller factories build Express handlers, so `http/` is the natural neighbour. The provided file descriptions do not say how the other three are used.

## Where to start

- `i18n/index.ts` and `i18n/context.ts` explain why `t` is request-scoped and how translations reach feature code.
- `security/versioned-secret.ts` is the base for every encrypted-at-rest field and its key rotation. Read it before the PII, TOTP or re-encryption code.
- For the controller side, `surfaces/create-search-controller.ts` shows the pipeline the other factories follow.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure["src/infrastructure/"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>40 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_src["src/<br/>21 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>52 files"]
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

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_contracts|scripts/contracts/]] · [[target-repo_scripts_docs|scripts/docs/]] · [[target-repo_src|src/]] · [[target-repo_src_app|src/app/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_config|src/infrastructure/config/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[target-repo_src_kernel|src/kernel/]] · [[target-repo_src_modules_notes|src/modules/notes/]]

## Files
- `src/infrastructure/i18n/boot.ts` — Brings up the single global i18next instance shared by every entry point: the real app boot (`app.ts`), the ops script `scripts/ops/run-job.ts` (rendering email copy outside the HTTP process), and jest's global setup (bound to `en`). Each caller works out where its locale directories live; this file only takes the resolved list and initializes i18next.
- `src/infrastructure/i18n/catalog.ts` — Defines where translations come from: finding dictionary files, merging them per locale, and producing the `resources` that `i18next.init()` receives at boot. It reads files only. The database overlay in `./overrides` layers on top of this output, and the dependency never runs the other way. A project that moves its dictionaries edits only this file.
- `src/infrastructure/i18n/config.ts` — Declares the locale configuration for a deployment: the default locale, the fallback locale, the set of supported languages, and how often the edited-copy overlay is refreshed. Values come from environment variables through the shared config system.
- `src/infrastructure/i18n/context.ts` — Provides request-scoped translation. `i18next`'s default export is one global instance with one active language, so overlapping requests in different languages would interleave. This file binds a `t` per language with `getFixedT` and carries it down the request's async chain with `AsyncLocalStorage`. Out-of-band work (queues, boot-time callbacks) is outside that chain and must bind a locale explicitly with `runWithLocale`.
- `src/infrastructure/i18n/index.ts` — Request-scoped i18n barrel. Code imports `t` and the other i18n helpers from `@infrastructure/i18n` and never from `'i18next'` directly. The i18next default export is one global instance with one active language, and this barrel keeps that global out of the request path (see `./context`). The file only re-exports. It defines no logic of its own.
- `src/infrastructure/i18n/locale-tag.ts` — Defines the single notion of "the same language tag" for the API. BCP 47 tags compare case-blind, and the canonical spelling (`pt-BR`, `zh-Hant-TW`) is what the API stores, returns and uses to name dictionary files. It is pure `Intl` with no imports, because `src/infrastructure/config/fields.ts` also reads it and that file sits near jest's global-setup import chain.
- `src/infrastructure/i18n/overrides.ts` — Implements the database overlay for i18n: admin-edited copy layered on top of the deployed dictionary files, plus which registered languages are switched on or off. A single refresh fills both, so the copy and the served-language list always come from the same read. Nothing is awaited on the request path, and only languages with a deployed dictionary file can be overridden.
- `src/infrastructure/i18n/served.ts` — Holds the single in-memory answer to "which languages does this deployment serve right now?", so negotiation, emails and stored snapshots all agree. A language is served if it is switched on (a deployed dictionary file or a registered row), and the fallback language always is. Switched-off languages are never selected; the fallback is used instead. State is filled by the database overlay's refresh (`./overrides`), never read from Mongo during a request. Until the first refresh lands it is empty, so only the deployed files are served.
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
[[target-repo_INDEX|← target-repo index]]
